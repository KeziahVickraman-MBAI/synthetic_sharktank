# Deep Tank backend (Python)

A small local service that does the two jobs the Next.js app cannot do well in TypeScript:

- **Embeddings** — turns idea text into vectors with a small model that runs on this machine
  (`BAAI/bge-small-en-v1.5`, 384 numbers per text), so no text leaves the computer. Stage 4 uses
  them to measure how far an idea is from the average.
- **Parametric CAD** — turns a *shape program* (named sliders plus an ordered list of boxes,
  cylinders, spheres and toruses that are added or cut) into a watertight STL, the same model as
  OpenSCAD source, and a printability report. Stage 5 uses it. The kernel is
  [manifold3d](https://github.com/elalish/manifold).

The service keeps no state. The app talks to it through `src/lib/tank/backend.ts`, which also
caches built meshes in `data/cache/mesh/`. If the service is not running, the app still works:
3D shows "engine offline" and novelty falls back to a word-based measure.

## Run it

You need [uv](https://docs.astral.sh/uv/) (`curl -LsSf https://astral.sh/uv/install.sh | sh`).
From the repo root:

```bash
npm run backend      # the Python service on http://127.0.0.1:8787
npm run dev:all      # the web app and the Python service together
```

`npm run backend` is short for:

```bash
uv run --project backend uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8787
```

The first run creates `backend/.venv` and downloads the embedding model (about 65 MB) into
`backend/.models/`. Both are git-ignored. The app looks for the service at `TANK_BACKEND_URL`
(default `http://127.0.0.1:8787`).

## Endpoints

| Endpoint | Request | Response |
|---|---|---|
| `GET /health` | – | `{ ok, embed_engine, cad_engine }`. `embed_engine` is `null` while the model is loading or if it could not be loaded. |
| `POST /embed` | `{ texts: string[] }` (at most 256) | `{ engine, dim, vectors }`, one unit-length vector per text. `503 { error }` when there is no model. |
| `POST /cad/build` | `{ program, values? }` | `{ stl_b64, scad, report }`, or `422 { error, errors[] }` when the program cannot be evaluated. |
| `POST /cad/parts` | `{ program, values?, inlays? }` | `{ pieces: [{ part, copy, inlay, volume, stl_b64 }] }`: the built model split into its parts for the viewer (each region belongs to the last added part that covers it; the cuts listed in `inlays` come back filled). Never for printing. |

```bash
curl -s localhost:8787/health
curl -s localhost:8787/cad/build -H 'content-type: application/json' -d '{
  "program": {
    "params": [{ "key": "d", "label": "Diameter", "value": 40, "min": 20, "max": 80, "step": 1 }],
    "parts": [
      { "name": "body", "op": "add", "shape": "cylinder", "size": ["d", "d", "50"], "round": "0", "sides": 0, "at": ["0", "0", "0"], "rot": ["0", "0", "0"], "repeat": 1 },
      { "name": "hollow", "op": "cut", "shape": "cylinder", "size": ["d - 4", "d - 4", "50"], "round": "0", "sides": 0, "at": ["0", "0", "2"], "rot": ["0", "0", "0"], "repeat": 1 }
    ],
    "notes": "Print upright, no supports."
  },
  "values": { "d": 60 }
}'
```

## Shape programs in one minute

The full contract is the comment block above `SHAPES` in `src/lib/tank/types.ts` and section 5.5
of `documentation/BUILD.md`. Units are millimetres and degrees.

- `params`: up to 8 sliders `{ key, label, value, min, max, step }`. `values` in the request
  overrides the defaults by key; every value is clamped to `min..max`.
- `parts`: up to 24, applied in order. `add` unions the part with everything so far, `cut`
  subtracts it. The first part must be `add`.
- Every number is an expression string over the parameter keys: `+ - * / ( )`, unary minus and
  `min() max() abs() sqrt()`. Expressions are parsed and checked against a whitelist; nothing
  is ever passed to `eval` (`app/expr.py`).
- Every shape is made sitting on its base, the centre of its bottom face at the origin:
  `box [x, y, z]` (`round` rounds the four vertical edges), `cylinder [bottom_d, top_d, height]`
  (`top_d` 0 is a cone, `sides` 3–12 makes a prism), `sphere [d]`, `torus [ring_d, tube_d]`
  (lying flat).
- Then, per part: rotate by `rot` about the origin (X, then Y, then Z), move by `at`, and if
  `repeat` is n > 1 make n copies spaced evenly around the vertical axis.
- Finally the model is centred on X and Y and dropped onto z = 0.

A program that cannot be evaluated (unknown name, wrong number of sizes, nothing left after
the cuts) is a `422`; `errors` name the part and field so a language model can repair it.
A program that builds but should not be printed is a `200` with `report.printable: false`
and the reasons in `report.warnings`.

`printable` means: a closed solid with volume, exactly one piece, fits a 220 × 220 × 250 mm
printer, and at least 60 mm² lying flat on the bed. Warnings that do not block: more than 15%
of the surface overhanging by more than 45°, a `wall`/`thick` parameter under 1.2 mm, and a
model more than four times taller than the square root of its footprint.

## Code map

| File | What it does |
|---|---|
| `app/main.py` | The three endpoints |
| `app/expr.py` | Safe expressions: parse, check, evaluate, write back out |
| `app/cad.py` | Checks a program, builds the solid with manifold3d, explains empty or split results |
| `app/report.py` | Binary STL writer and the printability report |
| `app/scad.py` | The same program as OpenSCAD source with Customizer sliders |
| `app/embed.py` | Loads the embedding model in the background and embeds text |

## Tests

```bash
uv run --project backend pytest
```

The embedding tests are skipped when the model cannot be loaded (first run with no internet).
