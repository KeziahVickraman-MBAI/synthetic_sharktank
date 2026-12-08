"""Sentence embeddings with a small local model (BAAI/bge-small-en-v1.5, 384 numbers per text).

The model runs on this machine through fastembed (ONNX), so no text ever leaves it. The
model files (about 65 MB) are downloaded once from Hugging Face into backend/.models/.

Loading happens on a background thread so the service can answer /health straight away.
If the model cannot be loaded (first run with no internet), `engine` stays None and the
TypeScript side falls back to its own lexical measure; there is deliberately no fallback here.
"""

from __future__ import annotations

import logging
import os
import threading
import time
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

import numpy as np

MODEL_NAME = "BAAI/bge-small-en-v1.5"
ENGINE = "bge-small-en-v1.5"  # the name reported to the app
CACHE_DIR = Path(__file__).resolve().parent.parent / ".models"
MAX_TEXTS = 256  # per call
RETRY_AFTER_S = 60.0  # after a failed load, try again at most this often

log = logging.getLogger("uvicorn.error")


@contextmanager
def _quiet_fastembed() -> Iterator[None]:
    """Mute fastembed's own log lines for a moment (it logs through loguru, when that is installed)."""
    try:
        from loguru import logger
    except ImportError:
        yield
        return
    logger.disable("fastembed")
    try:
        yield
    finally:
        logger.enable("fastembed")


class Embedder:
    def __init__(self) -> None:
        self._model = None
        self._lock = threading.Lock()  # guards the fields below and serialises embedding calls
        self._done = threading.Event()  # set when a load attempt has finished, well or badly
        self._loading = False
        self._last_attempt = 0.0
        self.dim: int | None = None
        self.error: str | None = None  # why the last load failed, in plain English

    @property
    def engine(self) -> str | None:
        """The model name once it is ready to use, else None."""
        return ENGINE if self._model is not None else None

    def start(self) -> None:
        """Begin loading in the background. Safe to call again: it does nothing while a load is
        running or the model is ready, and after a failure it retries at most once a minute."""
        with self._lock:
            if self._model is not None or self._loading:
                return
            if self._last_attempt and time.monotonic() - self._last_attempt < RETRY_AFTER_S:
                return
            self._loading = True
            self._last_attempt = time.monotonic()
            self._done.clear()
        threading.Thread(target=self._load, name="embed-model-loader", daemon=True).start()

    def wait(self, timeout: float) -> bool:
        """Block until the current load attempt finishes (or the timeout passes). True when the model is ready."""
        self._done.wait(timeout)
        return self._model is not None

    def _load(self) -> None:
        started = time.perf_counter()
        model, dim, error = None, None, None
        try:
            os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
            from fastembed import TextEmbedding  # imported here: it is slow to import and must not delay /health

            CACHE_DIR.mkdir(parents=True, exist_ok=True)
            try:  # the files are normally already here: load them without touching the network
                with _quiet_fastembed():  # "not in the cache" is expected on the first run, not an error
                    model = TextEmbedding(model_name=MODEL_NAME, cache_dir=str(CACHE_DIR), local_files_only=True)
            except Exception:
                log.info("Embedding model not in %s yet; downloading %s (about 65 MB, once).", CACHE_DIR, MODEL_NAME)
                model = TextEmbedding(model_name=MODEL_NAME, cache_dir=str(CACHE_DIR))
            dim = int(len(next(iter(model.embed(["warm up"])))))
        except Exception as err:  # offline on first run, disk full, ...
            model = None
            error = f"{type(err).__name__}: {err}".strip().splitlines()[0][:300].rstrip(".")
        with self._lock:
            self._model, self.dim, self.error = model, dim, error
            self._loading = False
        self._done.set()
        if model is not None:
            log.info("Embedding model %s ready (%d dimensions) in %.1f s.", ENGINE, dim, time.perf_counter() - started)
        else:
            log.warning("Embedding model could not be loaded, so /embed is off (%s).", error)

    def embed(self, texts: list[str]) -> np.ndarray:
        """Embed texts into unit-length vectors: an array of shape [len(texts), dim], float64."""
        if self._model is None:
            raise RuntimeError("the embedding model is not loaded")
        if not texts:
            return np.zeros((0, self.dim or 0), dtype=np.float64)
        with self._lock:
            vectors = np.asarray(list(self._model.embed(texts)), dtype=np.float64)
        norms = np.linalg.norm(vectors, axis=1, keepdims=True)
        return vectors / np.where(norms > 0, norms, 1.0)


embedder = Embedder()
