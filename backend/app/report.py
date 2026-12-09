"""Measuring a built solid: the binary STL and the printability report.

The report has exactly the fields of `PrintReport` in src/lib/tank/types.ts. A model is
`printable` when every blocking check passes:

    watertight  AND  exactly one piece  AND  fits the printer  AND  footprint >= 60 mm2  AND  volume > 0

Everything else is a warning: it is worth telling the user, but it does not stop a print.
"""

from __future__ import annotations

import math
import struct
from typing import Any

import numpy as np
from manifold3d import Manifold

from .cad import Built, explain_pieces, solid_pieces
from .expr import format_number

BED_MM = (220.0, 220.0, 250.0)  # printer volume: X, Y, Z
MIN_FOOTPRINT_MM2 = 60.0  # flat area that must touch the bed for the print to stick
MIN_WALL_MM = 1.2  # thinner walls than this may not print (three 0.4 mm lines)
MAX_OVERHANG_PCT = 15.0  # above this share of overhanging surface, warn that supports are needed
TIPPY_RATIO = 4.0  # taller than this many times the square root of the footprint: may tip over
BED_TOLERANCE_MM = 0.01  # a face this close to z = 0 is lying on the bed

# Rough weight of a print, per cm3 of the model's solid volume: PLA weighs 1.24 g/cm3, and at
# 20% infill plus the outer shells about 35% of the solid volume ends up as plastic.
EST_GRAMS_PER_CM3 = 1.24 * 0.35

# A face overhangs when its outward normal points more than 45 degrees below horizontal.
# The small margin stops faces at exactly 45 degrees (a chamfer, a cone) from counting.
_OVERHANG_NORMAL_Z = -math.sin(math.radians(45.0)) - 1e-3


def mesh_arrays(built: Built) -> tuple[np.ndarray, np.ndarray]:
    """The solid as (vertices [n, 3] float32, triangles [m, 3] vertex indices). Triangles are
    wound anticlockwise seen from outside, so their normals point outwards."""
    return solid_arrays(built.solid)


def solid_arrays(solid: Manifold) -> tuple[np.ndarray, np.ndarray]:
    """Any manifold3d solid as (vertices, triangles), as mesh_arrays."""
    mesh = solid.to_mesh()
    vertices = np.asarray(mesh.vert_properties, dtype=np.float32)[:, :3]
    triangles = np.asarray(mesh.tri_verts, dtype=np.int64)
    merge_from, merge_to = np.asarray(mesh.merge_from_vert, dtype=np.int64), np.asarray(mesh.merge_to_vert, dtype=np.int64)
    if merge_from.size:  # the kernel may list duplicate vertices to be welded; apply that so indices are topological
        remap = np.arange(len(vertices), dtype=np.int64)
        remap[merge_from] = merge_to
        triangles = remap[triangles]
    return vertices, triangles


def _face_normals(vertices: np.ndarray, triangles: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """(unit normals [m, 3], areas [m]) in double precision. A zero-area triangle gets a zero normal."""
    corners = vertices.astype(np.float64)[triangles]  # [m, 3, 3]
    cross = np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0])
    length = np.linalg.norm(cross, axis=1)
    normals = np.divide(cross, length[:, None], out=np.zeros_like(cross), where=length[:, None] > 0)
    return normals, length / 2


def is_watertight(triangles: np.ndarray, vertex_count: int) -> bool:
    """A closed, consistently oriented surface: every edge is used by exactly two triangles,
    once in each direction."""
    if len(triangles) == 0:
        return False
    edges = np.concatenate([triangles[:, [0, 1]], triangles[:, [1, 2]], triangles[:, [2, 0]]])
    forward = edges[:, 0] * vertex_count + edges[:, 1]
    backward = edges[:, 1] * vertex_count + edges[:, 0]
    if len(np.unique(forward)) != len(forward):
        return False
    return bool(np.array_equal(np.sort(forward), np.sort(backward)))


def stl_bytes(vertices: np.ndarray, triangles: np.ndarray) -> bytes:
    """Binary STL: an 80-byte header, a uint32 triangle count, then 50 bytes per triangle
    (normal, three corners, a spare uint16). Units are millimetres."""
    normals, _ = _face_normals(vertices, triangles)
    records = np.zeros(len(triangles), dtype=[("normal", "<f4", (3,)), ("corners", "<f4", (3, 3)), ("spare", "<u2")])
    records["normal"] = normals
    records["corners"] = vertices[triangles]
    header = b"Binary STL in millimetres, built by the Deep Tank CAD engine".ljust(80, b" ")
    return header + struct.pack("<I", len(triangles)) + records.tobytes()


def _mm(value: float) -> str:
    return format_number(round(value, 1))


def print_report(built: Built, vertices: np.ndarray, triangles: np.ndarray) -> dict[str, Any]:
    solid = built.solid
    normals, areas = _face_normals(vertices, triangles)
    total_area = float(areas.sum())

    x0, y0, z0, x1, y1, z1 = solid.bounding_box()
    bbox = (x1 - x0, y1 - y0, z1 - z0)
    volume_mm3 = float(solid.volume())

    # Faces lying on the bed: all three corners at z = 0 and facing straight down.
    top_of_face = vertices[triangles][:, :, 2].max(axis=1)
    on_bed = (top_of_face <= BED_TOLERANCE_MM) & (normals[:, 2] < -0.99)
    footprint = float(areas[on_bed].sum())
    overhanging = (normals[:, 2] < _OVERHANG_NORMAL_Z) & ~on_bed
    overhang_pct = 100.0 * float(areas[overhanging].sum()) / total_area if total_area > 0 else 0.0

    watertight = is_watertight(triangles, len(vertices))
    pieces = solid_pieces(solid)
    fits_bed = all(size <= limit + 1e-6 for size, limit in zip(bbox, BED_MM))
    printable = watertight and len(pieces) == 1 and fits_bed and footprint >= MIN_FOOTPRINT_MM2 and volume_mm3 > 0

    # Warnings, most important first: what blocks a print, then what may spoil one.
    warnings: list[str] = []
    if not watertight:
        warnings.append("The surface is not a closed solid, so a slicer cannot tell inside from outside.")
    if volume_mm3 <= 0:
        warnings.append("The model has no volume.")
    if len(pieces) > 1:
        warnings.append(explain_pieces(built, pieces))
    if not fits_bed:
        over = [
            f"{axis} is {_mm(size)} mm ({_mm(size - limit)} mm too {word})"
            for axis, size, limit, word in zip("XYZ", bbox, BED_MM, ("wide", "deep", "tall"))
            if size > limit + 1e-6
        ]
        warnings.append(f"Does not fit the {BED_MM[0]:.0f} × {BED_MM[1]:.0f} × {BED_MM[2]:.0f} mm printer: {', '.join(over)}.")
    if footprint < MIN_FOOTPRINT_MM2:
        if footprint < 0.05:
            warnings.append(f"Nothing flat touches the print bed — give it a flat base of at least {MIN_FOOTPRINT_MM2:.0f} mm².")
        else:
            warnings.append(f"Only {_mm(footprint)} mm² touches the print bed; it needs at least {MIN_FOOTPRINT_MM2:.0f} mm² to stick — widen the flat base.")
    for param in built.program.params:
        key = param.key.lower()
        if ("wall" in key or "thick" in key) and param.value < MIN_WALL_MM:
            warnings.append(f'Walls thinner than {MIN_WALL_MM} mm may not print: "{param.label}" is {format_number(round(param.value, 2))} mm.')
    if footprint >= 0.05 and bbox[2] > TIPPY_RATIO * math.sqrt(footprint):  # with no flat base at all, the warning above says it
        warnings.append(f"Tall and narrow ({_mm(bbox[2])} mm high on a {_mm(footprint)} mm² base): it may tip over; add a wider base or a brim.")
    if overhang_pct > MAX_OVERHANG_PCT:
        warnings.append(f"About {overhang_pct:.0f}% of the surface overhangs by more than 45°: it needs supports, or turn it so the overhangs face up.")

    return {
        "printable": bool(printable),
        "watertight": bool(watertight),
        "components": len(pieces),
        "fits_bed": bool(fits_bed),
        "bbox_mm": [round(size, 2) for size in bbox],
        "volume_cm3": round(volume_mm3 / 1000.0, 3),
        "footprint_mm2": round(footprint, 1),
        "overhang_pct": round(overhang_pct, 1),
        "triangles": int(len(triangles)),
        "est_grams": round(volume_mm3 / 1000.0 * EST_GRAMS_PER_CM3, 1),
        "warnings": warnings,
    }
