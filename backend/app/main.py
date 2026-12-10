"""The Deep Tank Python service (see documentation/BUILD.md, section 5.5).

    GET  /health     -> { ok, embed_engine, cad_engine }
    POST /embed      { texts }             -> { engine, dim, vectors }   (unit-length vectors)
    POST /cad/build  { program, values? }  -> { stl_b64, scad, report }  or 422 { error, errors }
    POST /cad/parts  { program, values?, inlays? } -> { pieces: [{ part, copy, inlay, volume, stl_b64 }] }

Run from the repo root:

    uv run --project backend uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8787

The service keeps no state and is only ever called by the Next.js server, never by a browser,
so it needs no CORS. Locally it binds to 127.0.0.1. Hosted online (backend/Dockerfile, see
docs/deploy-engine.md), set TANK_BACKEND_TOKEN: every call except /health must then carry the
same value in an `x-tank-token` header, so only the app's server can use the engine.
"""

from __future__ import annotations

import base64
import hmac
import logging
import os
import time
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse

from . import cad
from .embed import MAX_TEXTS, embedder
from .report import mesh_arrays, print_report, solid_arrays, stl_bytes
from .scad import scad_source

EMBED_WAIT_S = 20.0  # how long /embed waits for a model that is still loading before answering 503

log = logging.getLogger("uvicorn.error")


class _QuietHealth(logging.Filter):
    """Keeps the frequent /health polls out of the access log."""

    def filter(self, record: logging.LogRecord) -> bool:
        return "GET /health" not in record.getMessage()


logging.getLogger("uvicorn.access").addFilter(_QuietHealth())


@asynccontextmanager
async def lifespan(_: FastAPI):
    embedder.start()  # loads on a background thread; /health answers meanwhile
    yield


app = FastAPI(title="Deep Tank backend", version="0.1.0", lifespan=lifespan)


def _error(status: int, message: str, errors: list[str] | None = None) -> JSONResponse:
    body: dict[str, Any] = {"error": message}
    if errors is not None:
        body["errors"] = errors
    return JSONResponse(body, status_code=status)


# Empty (the default, and always the case locally) means no token is asked for.
TOKEN = os.environ.get("TANK_BACKEND_TOKEN", "").strip()


OPEN_PATHS = {"/", "/health"}


@app.middleware("http")
async def _require_token(request: Request, call_next):
    """With TANK_BACKEND_TOKEN set, refuse every call that does not carry it, except the two
    addresses a person may open in a browser: / and /health."""
    if TOKEN and request.url.path not in OPEN_PATHS:
        given = request.headers.get("x-tank-token", "")
        if not hmac.compare_digest(given.encode(), TOKEN.encode()):
            return _error(401, "This 3D engine only answers the app it belongs to: TANK_BACKEND_TOKEN is missing or different.")
    return await call_next(request)


async def _json_object(request: Request) -> dict[str, Any] | None:
    try:
        body = await request.json()
    except Exception:
        return None
    return body if isinstance(body, dict) else None


@app.get("/")
async def home() -> dict[str, Any]:
    """What a person sees opening the engine's address (for example the Space page): it is up, and it is not for browsers."""
    return {
        "ok": True,
        "message": "The Deep Tank 3D engine is running. Only the app's server can use it (it sends TANK_BACKEND_TOKEN), so a browser sees nothing more here. To check it, open /health.",
    }


@app.get("/health")
async def health() -> dict[str, Any]:
    return {"ok": True, "embed_engine": embedder.engine, "cad_engine": cad.ENGINE}


@app.post("/embed")
async def embed(request: Request) -> Any:
    body = await _json_object(request)
    texts = body.get("texts") if body else None
    if not isinstance(texts, list) or not all(isinstance(text, str) for text in texts):
        return _error(400, 'Send JSON shaped like { "texts": ["first text", "second text"] }.')
    if len(texts) > MAX_TEXTS:
        return _error(400, f"Send at most {MAX_TEXTS} texts per call (got {len(texts)}).")

    embedder.start()  # no effect when ready or loading; retries a failed load now and then
    if not await run_in_threadpool(embedder.wait, EMBED_WAIT_S):
        reason = f" ({embedder.error})" if embedder.error else ""
        state = "could not be loaded" if embedder.error else "is still loading; try again in a moment"
        return _error(503, f"The embedding model {state}{reason}.")

    started = time.perf_counter()
    vectors = await run_in_threadpool(embedder.embed, texts)
    log.info("embed: %d texts in %.0f ms", len(texts), 1000 * (time.perf_counter() - started))
    return {"engine": embedder.engine, "dim": embedder.dim, "vectors": vectors.tolist()}


def build_response(program: Any, values: Any) -> dict[str, Any]:
    """Program in, { stl_b64, scad, report } out. Raises cad.ProgramError for a program that cannot be evaluated."""
    started = time.perf_counter()
    built = cad.build_program(program, values)
    vertices, triangles = mesh_arrays(built)
    report = print_report(built, vertices, triangles)
    result = {
        "stl_b64": base64.b64encode(stl_bytes(vertices, triangles)).decode("ascii"),
        "scad": scad_source(built),
        "report": report,
    }
    log.info(
        "cad: %d parts -> %d triangles, printable=%s, %.0f ms",
        len(built.program.parts),
        report["triangles"],
        report["printable"],
        1000 * (time.perf_counter() - started),
    )
    return result


@app.post("/cad/build")
async def cad_build(request: Request) -> Any:
    body = await _json_object(request)
    if body is None:
        message = "the request body must be JSON shaped like { program, values? }"
        return _error(422, f"The shape program could not be built: {message}", [message])
    try:
        return await run_in_threadpool(build_response, body.get("program"), body.get("values"))
    except cad.ProgramError as err:
        return _error(422, err.summary, err.errors)
    except Exception as err:  # a bug or a kernel failure: say so plainly rather than drop the connection
        log.exception("cad: unexpected failure")
        return _error(500, f"The CAD engine hit an unexpected problem ({type(err).__name__}).")


def parts_response(program: Any, values: Any, inlays: Any) -> dict[str, Any]:
    """The model split into its parts for the viewer (see cad.view_pieces). Not for printing."""
    started = time.perf_counter()
    built = cad.build_program(program, values)
    wanted = {int(i) for i in inlays if isinstance(i, int) and not isinstance(i, bool)} if isinstance(inlays, list) else set()
    pieces = []
    for piece in cad.view_pieces(built, wanted):
        vertices, triangles = solid_arrays(piece.solid)
        if not len(triangles):
            continue
        pieces.append(
            {
                "part": piece.part,
                "copy": piece.copy,
                "inlay": piece.inlay,
                "volume": round(piece.solid.volume(), 2),
                "stl_b64": base64.b64encode(stl_bytes(vertices, triangles)).decode("ascii"),
            }
        )
    log.info("cad parts: %d parts -> %d pieces, %.0f ms", len(built.program.parts), len(pieces), 1000 * (time.perf_counter() - started))
    return {"pieces": pieces}


@app.post("/cad/parts")
async def cad_parts(request: Request) -> Any:
    body = await _json_object(request)
    if body is None:
        message = "the request body must be JSON shaped like { program, values?, inlays? }"
        return _error(422, f"The shape program could not be built: {message}", [message])
    try:
        return await run_in_threadpool(parts_response, body.get("program"), body.get("values"), body.get("inlays"))
    except cad.ProgramError as err:
        return _error(422, err.summary, err.errors)
    except Exception as err:
        log.exception("cad parts: unexpected failure")
        return _error(500, f"The CAD engine hit an unexpected problem ({type(err).__name__}).")
