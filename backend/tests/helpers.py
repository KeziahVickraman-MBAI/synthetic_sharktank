"""Small builders so tests read like shape programs."""

from __future__ import annotations

import base64
import struct
from typing import Any

import numpy as np

from app.main import build_response


def param(key: str, value: float, lo: float, hi: float, label: str | None = None, step: float = 1) -> dict[str, Any]:
    return {"key": key, "label": label or key, "value": value, "min": lo, "max": hi, "step": step}


def part(
    name: str,
    shape: str,
    size: list[Any],
    op: str = "add",
    at: tuple[Any, Any, Any] = ("0", "0", "0"),
    rot: tuple[Any, Any, Any] = ("0", "0", "0"),
    round: Any = "0",
    sides: int = 0,
    repeat: int = 1,
) -> dict[str, Any]:
    return {
        "name": name,
        "op": op,
        "shape": shape,
        "size": [str(entry) for entry in size],
        "round": str(round),
        "sides": sides,
        "at": [str(entry) for entry in at],
        "rot": [str(entry) for entry in rot],
        "repeat": repeat,
    }


def program(parts: list[dict[str, Any]], params: list[dict[str, Any]] | None = None, notes: str = "") -> dict[str, Any]:
    return {"params": params or [], "parts": parts, "notes": notes}


def build(prog: dict[str, Any], values: dict[str, Any] | None = None) -> dict[str, Any]:
    """The same function the /cad/build endpoint runs: { stl_b64, scad, report }."""
    return build_response(prog, values)


def report(parts: list[dict[str, Any]], params: list[dict[str, Any]] | None = None, values: dict[str, Any] | None = None) -> dict[str, Any]:
    return build(program(parts, params), values)["report"]


def read_stl(stl_b64: str) -> tuple[np.ndarray, np.ndarray]:
    """Decode a binary STL into (normals [n, 3], corners [n, 3, 3]), checking its size on the way."""
    data = base64.b64decode(stl_b64)
    (count,) = struct.unpack_from("<I", data, 80)
    assert len(data) == 84 + 50 * count, "binary STL must be 84 bytes plus 50 per triangle"
    records = np.frombuffer(data, dtype=[("normal", "<f4", (3,)), ("corners", "<f4", (3, 3)), ("spare", "<u2")], offset=84)
    return records["normal"].astype(np.float64), records["corners"].astype(np.float64)
