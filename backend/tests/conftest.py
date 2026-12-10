"""Shared test setup.

Makes `import app` work whatever directory pytest is started from: `uv run --project backend
pytest` from the repo root (the command in documentation/BUILD.md), or `uv run pytest` inside
backend/.
"""

import shutil
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

_stray_cache: Path | None = None


def pytest_configure(config):
    """Started from the repo root, pytest finds no config file there, so it would leave its
    .pytest_cache folder in the repo root, outside backend/. If that folder is not there yet,
    remember it so pytest_unconfigure can take it away again. (Run from backend/, or as
    `pytest backend`, and the cache is kept in backend/.pytest_cache as usual.)"""
    global _stray_cache
    try:
        cache_dir = Path(config.rootpath, config.getini("cache_dir"))
    except ValueError:  # the cache plugin is switched off (-p no:cacheprovider): nothing will be written
        return
    if config.rootpath != BACKEND_DIR and not cache_dir.exists():
        _stray_cache = cache_dir


def pytest_unconfigure(config):
    if _stray_cache is not None and (_stray_cache / "CACHEDIR.TAG").is_file():  # only ever a folder pytest itself just made
        shutil.rmtree(_stray_cache, ignore_errors=True)
