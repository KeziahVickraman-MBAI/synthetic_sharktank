"""The shape-program CAD engine.

A shape program is a small, safe CAD language written by a language model. The single source
of truth for what it means is the comment block above SHAPES in src/lib/tank/types.ts, plus
section 5.5 of documentation/BUILD.md. In short:

* params: up to 8 named numbers (the sliders), each with a default, a min and a max
* parts:  up to 24 parts applied in order; "add" unions the part with everything built so
          far, "cut" subtracts it. The first part must be "add".

Units are millimetres and degrees. Every number in a part is an expression over the
parameter keys (see expr.py).

How one part becomes a solid:

1. Build the shape sitting on its base: the centre of its bottom face is at the origin and
   it extends up +Z.
       box      [x, y, z]                  centred in X and Y; `round` > 0 rounds the four vertical edges
       cylinder [bottom_d, top_d, height]  axis along Z; top_d 0 is a cone; `sides` 3..12 makes a prism
       sphere   [d]                        its lowest point is at the origin
       torus    [ring_d, tube_d]           lying flat, its lowest point at z = 0
2. Rotate by `rot` (degrees, about the origin, X then Y then Z).
3. Move by `at`.
4. If `repeat` n > 1: make n copies, each turned a further 360/n degrees about the world Z axis.
5. Union with (add) or subtract from (cut) the solid so far.

Finally the whole solid is centred on X and Y and dropped so its lowest point is z = 0.

This module turns a program into a manifold3d solid (or a list of specific, plain-English
errors). report.py measures the solid and scad.py writes the same program as OpenSCAD.
"""

from __future__ import annotations

import difflib
import keyword
import math
import re
from dataclasses import dataclass
from importlib import metadata
from typing import Any

import numpy as np
from manifold3d import CrossSection, Error, Manifold, OpType

from .expr import FUNCTIONS, Expr, ExprError, UnknownName, compile_expr, format_number, quote

ENGINE = f"manifold3d {metadata.version('manifold3d')}"

MAX_PARAMS = 8
MAX_PARTS = 24
MAX_REPEAT = 24
MAX_ERRORS = 12  # more than this is noise for whoever has to repair the program
ROUND_MARGIN = 0.01  # mm left flat between two rounded corners, so a fully rounded box is still a valid outline

# shape -> what each `size` entry means (which also fixes how many entries there must be)
SHAPES: dict[str, tuple[str, ...]] = {
    "box": ("x size", "y size", "z size"),
    "cylinder": ("bottom diameter", "top diameter", "height"),
    "sphere": ("diameter",),
    "torus": ("ring diameter", "tube diameter"),
}
_A_SHAPE = {"box": "a box", "cylinder": "a cylinder", "sphere": "a sphere", "torus": "a torus"}

_KEY = re.compile(r"^[A-Za-z_][A-Za-z0-9_]{0,39}$")
# Words a parameter key cannot be: they mean something else in an expression or in the .scad file.
_RESERVED = (
    set(FUNCTIONS)
    | set(keyword.kwlist)
    | {"module", "function", "let", "each", "echo", "use", "include", "true", "false", "undef"}
)


class ProgramError(Exception):
    """The program cannot be evaluated at all (HTTP 422).

    `errors` are specific, plain English and name the part: they are handed back to the
    language model so it can repair its own program."""

    def __init__(self, errors: list[str]):
        extra = len(errors) - MAX_ERRORS
        self.errors = errors[:MAX_ERRORS] + ([f"…and {extra} more"] if extra > 0 else [])
        more = f" (and {len(errors) - 1} more)" if len(errors) > 1 else ""
        self.summary = f"The shape program could not be built: {errors[0]}{more}"
        super().__init__(self.summary)


@dataclass
class Param:
    key: str
    label: str
    value: float  # the value in use: the override if one was sent, else the default, clamped to min..max
    min: float
    max: float
    step: float


@dataclass
class Part:
    index: int  # 1-based, as people and error messages count
    name: str
    op: str  # "add" | "cut"
    shape: str
    size: list[Expr]
    round: Expr | None  # box only
    sides: int  # cylinder only: 0 = round, 3..12 = prism
    at: list[Expr]
    rot: list[Expr]
    repeat: int
    # the same fields worked out with the current parameter values
    size_v: tuple[float, ...]
    round_v: float
    at_v: tuple[float, float, float]
    rot_v: tuple[float, float, float]

    @property
    def label(self) -> str:
        return part_label(self.index, self.name)


@dataclass
class Program:
    params: list[Param]
    parts: list[Part]
    notes: str


@dataclass
class Built:
    program: Program
    solid: Manifold  # centred on X and Y, lowest point at z = 0
    offset: tuple[float, float, float]  # the move that centred it
    part_solids: list[Manifold]  # one per part after rotate, move and repeat (before centring)


def part_label(index: int, name: str) -> str:
    return f'part {index} "{name}"' if name else f"part {index}"


# ---------- reading and checking a program ----------


def _number(raw: Any) -> float | None:
    if isinstance(raw, bool) or not isinstance(raw, (int, float)) or not math.isfinite(raw):
        return None
    return float(raw)


def _whole(raw: Any) -> int | None:
    number = _number(raw)
    return int(number) if number is not None and number == int(number) else None


def _default_step(lo: float, hi: float) -> float:
    span = hi - lo
    return 1.0 if span >= 20 else 0.5 if span >= 5 else 0.1


def _name_hint(name: str, env: dict[str, float]) -> str:
    if not env:
        return " — this program has no parameters, so use plain numbers"
    close = difflib.get_close_matches(name, list(env), n=1, cutoff=0.6)
    known = ", ".join(env)
    return f' — did you mean "{close[0]}"? Known names: {known}' if close else f" — known names: {known}"


def _field(raw: Any, where: str, env: dict[str, float], errors: list[str]) -> tuple[Expr, float] | None:
    """Parse and work out one expression; on failure, record an error that starts with `where`."""
    try:
        expr = compile_expr(raw)
        return expr, expr.value(env)
    except UnknownName as err:
        errors.append(f"{where}: {err}{_name_hint(err.name, env)}")
    except ExprError as err:
        errors.append(f"{where}: {err}")
    return None


def _got(value: float, expr: Expr) -> str:
    """ "got -4.8 from "body_d - 2*wall"" — shows the sum behind a bad number when there is one."""
    plain = format_number(value)
    return f"got {plain}" if expr.source == plain else f'got {plain} from "{quote(expr.source)}"'


def _compile_params(raw_params: list[Any], values: dict[str, Any], errors: list[str]) -> list[Param]:
    params: list[Param] = []
    seen: set[str] = set()
    for i, raw in enumerate(raw_params[:MAX_PARAMS], start=1):
        where = f"parameter {i}"
        if not isinstance(raw, dict):
            errors.append(f"{where}: must be an object with key, label, value, min and max")
            continue
        key = raw.get("key")
        if not isinstance(key, str) or not _KEY.match(key):
            errors.append(f"{where}: key must be a short snake_case name such as body_d, got {quote(repr(key), 40)}")
            continue
        where = f'parameter "{key}"'
        if key in _RESERVED:
            errors.append(f'{where}: "{key}" is a reserved word and cannot be a key — try {key}_mm')
            continue
        if key in seen:
            errors.append(f"{where}: this key is used twice — every parameter needs its own key")
            continue
        seen.add(key)

        numbers = {name: _number(raw.get(name)) for name in ("value", "min", "max")}
        missing = [name for name, number in numbers.items() if number is None]
        if missing:
            for name in missing:
                errors.append(f"{where}: {name} must be a number, got {quote(repr(raw.get(name)), 30)}")
            continue
        default, lo, hi = numbers["value"], numbers["min"], numbers["max"]
        assert default is not None and lo is not None and hi is not None
        if lo > hi:
            errors.append(f"{where}: min ({format_number(lo)}) is greater than max ({format_number(hi)})")
            continue

        override = _number(values.get(key))
        value = min(max(default if override is None else override, lo), hi)
        step = _number(raw.get("step"))
        label = raw.get("label")
        params.append(
            Param(
                key=key,
                label=quote(label, 80) if isinstance(label, str) and label.strip() else key,
                value=value,
                min=lo,
                max=hi,
                step=step if step is not None and step > 0 else _default_step(lo, hi),
            )
        )
    return params


def _triple(raw: Any, field: str, where: str, env: dict[str, float], errors: list[str]) -> tuple[list[Expr], tuple[float, float, float]] | None:
    """`at` or `rot`: three expressions. Missing means all zero."""
    if raw is None:
        raw = ["0", "0", "0"]
    if not isinstance(raw, list):
        errors.append(f"{where}: {field} must be a list of 3 expressions [x, y, z]")
        return None
    if len(raw) != 3:
        errors.append(f"{where}: {field} needs 3 entries [x, y, z], got {len(raw)}")
        return None
    results = [_field(entry, f"{where}: {field}[{i}] ({axis})", env, errors) for i, (entry, axis) in enumerate(zip(raw, "xyz"))]
    if any(result is None for result in results):
        return None
    exprs = [result[0] for result in results if result]
    x, y, z = (result[1] for result in results if result)
    return exprs, (x, y, z)


def _compile_part(index: int, raw: Any, env: dict[str, float], errors: list[str]) -> Part | None:
    if not isinstance(raw, dict):
        errors.append(f"part {index}: must be an object with name, op, shape, size, at and rot")
        return None
    raw_name = raw.get("name")
    name = quote(raw_name, 48) if isinstance(raw_name, str) else ""
    where = part_label(index, name)
    before = len(errors)

    op = raw.get("op")
    if op not in ("add", "cut"):
        errors.append(f'{where}: op must be "add" or "cut", got {quote(repr(op), 30)}')
    elif index == 1 and op != "add":
        errors.append(f'{where}: the first part must be "add" — there is nothing to cut from yet')

    shape = raw.get("shape")
    size: list[Expr] = []
    size_v: tuple[float, ...] = ()
    if not isinstance(shape, str) or shape not in SHAPES:
        hint = " (for a cone, use a cylinder with a top diameter of 0)" if shape == "cone" else ""
        errors.append(f"{where}: unknown shape {quote(repr(shape), 30)} — use box, cylinder, sphere or torus{hint}")
        shape = ""
    else:
        meanings = SHAPES[shape]
        raw_size = raw.get("size")
        if not isinstance(raw_size, list):
            errors.append(f"{where}: size must be a list of expressions [{', '.join(meanings)}]")
        elif len(raw_size) != len(meanings):
            entries = "1 entry" if len(meanings) == 1 else f"{len(meanings)} entries"
            errors.append(f"{where}: size needs {entries} for {_A_SHAPE[shape]}, got {len(raw_size)} — use [{', '.join(meanings)}]")
        else:
            results = [_field(entry, f"{where}: size[{i}] ({meanings[i]})", env, errors) for i, entry in enumerate(raw_size)]
            if all(results):
                size = [result[0] for result in results if result]
                size_v = tuple(result[1] for result in results if result)
                for i, (expr, value) in enumerate(zip(size, size_v)):
                    may_be_zero = shape == "cylinder" and i == 1  # a cone
                    if value < 0 or (value == 0 and not may_be_zero):
                        need = "0 or more" if may_be_zero else "greater than 0"
                        errors.append(f"{where}: size[{i}] ({meanings[i]}) must be {need}, {_got(value, expr)}")

    round_expr: Expr | None = None
    round_v = 0.0
    if shape == "box":
        raw_round = raw.get("round")
        result = _field("0" if raw_round in (None, "") else raw_round, f"{where}: round", env, errors)
        if result:
            round_expr, round_v = result

    sides = 0
    if shape == "cylinder":
        raw_sides = raw.get("sides")
        whole = 0 if raw_sides is None else _whole(raw_sides)
        if whole is None or not (whole == 0 or 3 <= whole <= 12):
            errors.append(f"{where}: sides must be 0 for a round cylinder, or a whole number from 3 to 12 for a prism, got {quote(repr(raw_sides), 30)}")
        else:
            sides = whole

    at = _triple(raw.get("at"), "at", where, env, errors)
    rot = _triple(raw.get("rot"), "rot", where, env, errors)

    raw_repeat = raw.get("repeat")
    repeat = 1 if raw_repeat is None else _whole(raw_repeat)
    if repeat is None or repeat < 0 or repeat > MAX_REPEAT:
        errors.append(f"{where}: repeat must be a whole number from 1 to {MAX_REPEAT}, got {quote(repr(raw_repeat), 30)}")
        repeat = 1

    if len(errors) > before or at is None or rot is None:
        return None
    return Part(
        index=index,
        name=name,
        op=str(op),
        shape=shape,
        size=size,
        round=round_expr,
        sides=sides,
        at=at[0],
        rot=rot[0],
        repeat=max(repeat, 1),  # 0 is read as "no repeat"
        size_v=size_v,
        round_v=round_v,
        at_v=at[1],
        rot_v=rot[1],
    )


def compile_program(raw_program: Any, raw_values: Any = None) -> Program:
    """Check a program and work out every number in it. Raises ProgramError listing every
    problem found, so a repair can fix them all in one go.

    `raw_values` overrides parameter defaults by key. Values are clamped to each parameter's
    min..max; keys that are not parameters, and values that are not numbers, are ignored."""
    if not isinstance(raw_program, dict):
        raise ProgramError(["the program must be an object with params, parts and notes"])
    errors: list[str] = []

    raw_params, raw_parts = raw_program.get("params"), raw_program.get("parts")
    if not isinstance(raw_params, list):
        errors.append("params must be a list of parameters (it may be empty)")
        raw_params = []
    if not isinstance(raw_parts, list):
        errors.append("parts must be a list of parts")
        raw_parts = []
    elif not raw_parts:
        errors.append('the program has no parts — add at least one "add" part')
    if raw_values is not None and not isinstance(raw_values, dict):
        errors.append("values must be an object of numbers keyed by parameter key")
        raw_values = None
    if len(raw_params) > MAX_PARAMS:
        errors.append(f"the program has {len(raw_params)} parameters; the limit is {MAX_PARAMS}")
    if len(raw_parts) > MAX_PARTS:
        errors.append(f"the program has {len(raw_parts)} parts; the limit is {MAX_PARTS}")

    params = _compile_params(raw_params, raw_values or {}, errors)
    env = {param.key: param.value for param in params}
    parts = [_compile_part(i, raw, env, errors) for i, raw in enumerate(raw_parts[:MAX_PARTS], start=1)]
    if errors:
        raise ProgramError(errors)

    notes = raw_program.get("notes")
    return Program(params=params, parts=[part for part in parts if part], notes=notes if isinstance(notes, str) else "")


# ---------- shapes ----------


def segments(diameter: float) -> int:
    """How many straight edges to give a circle of this diameter (mm): smooth where it shows,
    light where it does not. Always a multiple of 4. scad.py writes the same rule into the
    OpenSCAD file as segs()."""
    if diameter >= 30:
        return 64
    if diameter >= 12:
        return 48
    if diameter >= 5:
        return 32
    return 24


def corner_radius(x: float, y: float, wanted: float) -> float:
    """The corner radius actually used for a box: never more than just under half the smaller side."""
    return max(0.0, min(wanted, min(x, y) / 2 - ROUND_MARGIN))


def _box(x: float, y: float, z: float, wanted_radius: float) -> Manifold:
    radius = corner_radius(x, y, wanted_radius)
    if radius <= 0:
        return Manifold.cube((x, y, z)).translate((-x / 2, -y / 2, 0.0))
    quarter = segments(2 * radius) // 4  # edges per rounded corner
    outline = []
    for cx, cy, start in ((1, 1, 0.0), (-1, 1, 90.0), (-1, -1, 180.0), (1, -1, 270.0)):  # anticlockwise
        for i in range(quarter + 1):
            angle = math.radians(start + 90.0 * i / quarter)
            outline.append((cx * (x / 2 - radius) + radius * math.cos(angle), cy * (y / 2 - radius) + radius * math.sin(angle)))
    return Manifold.extrude(CrossSection([np.array(outline, dtype=np.float64)]), z)


def _cylinder(bottom_d: float, top_d: float, height: float, sides: int) -> Manifold:
    edges = sides if sides >= 3 else segments(max(bottom_d, top_d))
    return Manifold.cylinder(height, bottom_d / 2, top_d / 2, edges)


def _sphere(d: float) -> Manifold:
    return Manifold.sphere(d / 2, segments(d)).translate((0.0, 0.0, d / 2))


def _torus(ring_d: float, tube_d: float) -> Manifold:
    # A circle revolved about the Z axis. If the tube is fatter than the ring, the kernel keeps
    # only the half of the circle on the outer side of the axis (scad.py clips the same way).
    profile = CrossSection.circle(tube_d / 2, segments(tube_d)).translate((ring_d / 2, 0.0))
    return Manifold.revolve(profile, segments(ring_d + tube_d)).translate((0.0, 0.0, tube_d / 2))


SOFT_SHARE = 0.16  # the finished look rounds every edge of a box or cylinder by this share of its smallest size…
SOFT_MIN_MM = 0.4
SOFT_MAX_MM = 3.5  # …between these limits, as a moulded part would be


def soft_radius(part: Part) -> float:
    """How much the finished look rounds the edges of this part (0 for spheres and tori, already round)."""
    size = part.size_v
    if part.shape == "box":
        smallest = min(size[0], size[1], size[2])
    elif part.shape == "cylinder":
        smallest = min(max(size[0], size[1]), size[2])
    else:
        return 0.0
    return min(SOFT_MAX_MM, max(SOFT_MIN_MM, SOFT_SHARE * smallest), 0.45 * smallest)


def _soft_shape(part: Part, r: float) -> Manifold:
    """The part's shape on its base with every edge rounded by r: the shape shrunk by r all round,
    then swept by a ball of radius r (a Minkowski sum). Same outside size as the sharp shape."""
    size = part.size_v
    ball = Manifold.sphere(r, 16)
    if part.shape == "box":
        x, y, z = (max(0.05, v - 2 * r) for v in size[:3])
        core = _box(x, y, z, max(0.0, part.round_v - r))
    else:
        bottom, top, height = max(0.05, size[0] - 2 * r), max(0.0, size[1] - 2 * r), max(0.05, size[2] - 2 * r)
        core = _cylinder(bottom, max(top, 0.05) if size[1] > 0 else 0.0, height, part.sides)
    return core.translate((0.0, 0.0, r)).minkowski_sum(ball)


def part_solid(part: Part, soft: bool = False) -> Manifold:
    """One part, in place: shape on its base -> rotate -> move -> repeat around Z. `soft` rounds
    the edges of a box or cylinder (the finished look in the viewer; never for printing)."""
    size = part.size_v
    r = soft_radius(part) if soft else 0.0
    if r > 0:
        solid = _soft_shape(part, r)
    elif part.shape == "box":
        solid = _box(size[0], size[1], size[2], part.round_v)
    elif part.shape == "cylinder":
        solid = _cylinder(size[0], size[1], size[2], part.sides)
    elif part.shape == "sphere":
        solid = _sphere(size[0])
    else:
        solid = _torus(size[0], size[1])
    if any(part.rot_v):
        solid = solid.rotate(part.rot_v)  # degrees; about the global X, then Y, then Z axis
    if any(part.at_v):
        solid = solid.translate(part.at_v)
    if part.repeat > 1:
        turn = 360.0 / part.repeat
        solid = Manifold.batch_boolean([solid.rotate((0.0, 0.0, turn * k)) for k in range(part.repeat)], OpType.Add)
    return solid


# ---------- building ----------


def _apply(solid: Manifold, part: Part, piece: Manifold) -> Manifold:
    return solid + piece if part.op == "add" else solid - piece


def build(program: Program) -> Built:
    """Run the program through the CSG kernel. Raises ProgramError if nothing is left."""
    pieces = [part_solid(part) for part in program.parts]
    solid = Manifold()
    for part, piece in zip(program.parts, pieces):
        solid = _apply(solid, part, piece)
    status = solid.status()
    if status != Error.NoError:
        raise ProgramError([f"the 3D kernel could not combine these parts ({status.name}) — simplify the program"])
    if solid.is_empty():
        raise ProgramError([_explain_empty(program, pieces)])
    x0, y0, z0, x1, y1, _ = solid.bounding_box()
    offset = (-(x0 + x1) / 2, -(y0 + y1) / 2, -z0)
    return Built(program=program, solid=solid.translate(offset), offset=offset, part_solids=pieces)


def build_program(raw_program: Any, raw_values: Any = None) -> Built:
    return build(compile_program(raw_program, raw_values))


def _explain_empty(program: Program, pieces: list[Manifold]) -> str:
    solid = Manifold()
    culprit: Part | None = None
    for part, piece in zip(program.parts, pieces):
        was_empty = solid.is_empty()
        solid = _apply(solid, part, piece)
        if part.op == "cut" and not was_empty and solid.is_empty():
            culprit = part
        elif not solid.is_empty():
            culprit = None
    if culprit:
        return f"the result is empty: {culprit.label} is a cut that removes everything built before it — make it smaller than what it cuts into"
    return "the result is empty: no part makes a solid — check the sizes"


# ---------- separate pieces ----------


def solid_pieces(solid: Manifold) -> list[Manifold]:
    """The separate solid pieces of a model, largest first. The kernel also reports enclosed
    hollows as components (with negative volume); those are not pieces."""
    pieces = [piece for piece in solid.decompose() if piece.volume() > 0]
    return sorted(pieces, key=lambda piece: -piece.volume())


def _quoted_list(names: list[str]) -> str:
    quoted = [f'"{name}"' for name in names]
    return quoted[0] if len(quoted) == 1 else ", ".join(quoted[:-1]) + " and " + quoted[-1]


def explain_pieces(built: Built, pieces: list[Manifold]) -> str:
    """One sentence saying why the model came out in several pieces and what to change.
    `pieces` is solid_pieces(built.solid) with more than one entry."""
    count = len(pieces)
    parts = built.program.parts
    placed = [piece.translate(built.offset) for piece in built.part_solids]  # same frame as the finished solid

    # "The body" is the biggest piece; between pieces of much the same size, the one holding the first part.
    rivals = [piece for piece in pieces[:8] if piece.volume() >= 0.9 * pieces[0].volume()]
    body = max(rivals, key=lambda piece: (placed[0] ^ piece).volume()) if len(rivals) > 1 else pieces[0]

    detached: list[Part] = []  # added parts with nothing joined to the body
    partly: list[Part] = []  # added parts that are partly in the body and partly in a loose piece
    for part, solid in zip(parts, placed):
        if part.op != "add":
            continue
        volume = solid.volume()
        in_body = (solid ^ body).volume()
        in_loose = (solid ^ built.solid).volume() - in_body  # what is left of the part outside the body
        if in_loose <= 1e-6 * volume:
            continue
        (detached if in_body <= 0.01 * volume else partly).append(part)

    if detached:
        names = [part.name or f"part {part.index}" for part in detached[:3]]
        listing = _quoted_list(names)
        if len(detached) > 3:
            listing = ", ".join(f'"{name}"' for name in names) + f" and {len(detached) - 3} more"
        gap = ""
        if len(detached) == 1:
            x0, y0, z0, x1, y1, z1 = built.solid.bounding_box()
            reach = math.dist((x0, y0, z0), (x1, y1, z1))
            distance = placed[detached[0].index - 1].min_gap(body, reach)
            gap = f" (the gap is {format_number(round(distance, 1))} mm)" if distance >= 0.05 else " (it only just touches)"
        verb = "does not touch" if len(detached) == 1 else "do not touch"
        return f"The result is {count} separate pieces; {listing} {verb} the body{gap} — overlap parts by at least 1 mm."

    repeated = next((part for part in partly if part.repeat > 1), None)
    if repeated:
        name = repeated.name or f"part {repeated.index}"
        return f'The result is {count} separate pieces; some copies of "{name}" do not touch the body — overlap parts by at least 1 mm.'

    # Nothing was added loose, so cuts must have sliced the model apart. Replay the build to find them.
    solid = Manifold()
    before = 0
    splitters: list[Part] = []
    for part, piece in zip(parts, built.part_solids):
        solid = _apply(solid, part, piece)
        after = len(solid_pieces(solid))
        if part.op == "cut" and after > before:
            splitters.append(part)
        before = after
    if len(splitters) == 1:
        return f"The result is {count} separate pieces; {splitters[0].label} is a cut that slices the model apart — make that cut smaller so the pieces stay joined."
    if splitters:
        others = len(splitters) - 1
        return (
            f"The result is {count} separate pieces; {splitters[0].label} and {others} more cut{'s' if others > 1 else ''} slice the model apart"
            " — make those cuts smaller so the pieces stay joined."
        )
    return f"The result is {count} separate pieces — overlap parts by at least 1 mm so they join into one."


# ---------- the model taken apart (for the viewer's product look and its break-down) ----------

MAX_VIEW_PIECES = 80  # more than this and repeated parts stay together as one piece each
MIN_VIEW_VOLUME = 0.5  # mm3: slivers smaller than this are left out


@dataclass
class ViewPiece:
    part: int  # 0-based index of the part in the program
    copy: int  # which separate lump of that part (0 for most parts; each copy of a repeat)
    inlay: bool  # True: the solid an opening removed, shown filled (a light pipe, a screen, a grille)
    solid: Manifold  # in the same frame as Built.solid


def _lumps(solid: Manifold, split: bool) -> list[Manifold]:
    if solid.is_empty() or solid.volume() < MIN_VIEW_VOLUME:
        return []
    if not split:
        return [solid]
    return [lump for lump in solid_pieces(solid) if lump.volume() >= MIN_VIEW_VOLUME]


def view_pieces(built: Built, inlays: set[int] | None = None, soft: bool = True) -> list[ViewPiece]:
    """The finished solid split into the parts that made it, for showing (never for printing).

    Each region of the model belongs to the LAST added part that covers it, so a button pressed
    into a body comes out whole and leaves its socket in the body, as in a real assembly. Every
    added piece keeps the cuts made after it. For the cuts listed in `inlays`, the solid that the
    cut removed is returned too, trimmed by everything after it, so a light ring or a screen can
    be shown filled in its own material. Pieces of a repeated part come out one per copy.
    With `soft`, every added box and cylinder has its edges rounded as a moulded part would
    (openings stay crisp), so the pieces show the finished product rather than the print."""
    inlays = inlays or set()
    parts = built.program.parts
    solids = [part_solid(part, soft=True) if soft and part.op == "add" else piece for part, piece in zip(parts, built.part_solids)]
    count = len(parts)
    later_adds: list[Manifold] = [Manifold()] * (count + 1)
    later_cuts: list[Manifold] = [Manifold()] * (count + 1)
    for i in range(count - 1, -1, -1):
        later_adds[i] = later_adds[i + 1] + solids[i] if parts[i].op == "add" else later_adds[i + 1]
        later_cuts[i] = later_cuts[i + 1] + solids[i] if parts[i].op == "cut" else later_cuts[i + 1]

    raw: list[tuple[int, bool, Manifold, bool]] = []
    so_far = Manifold()
    for i, (part, piece) in enumerate(zip(parts, solids)):
        if part.op == "add":
            raw.append((i, False, piece - later_cuts[i + 1] - later_adds[i + 1], part.repeat > 1))
        elif i in inlays and not so_far.is_empty():
            raw.append((i, True, (so_far ^ piece) - later_cuts[i + 1] - later_adds[i + 1], part.repeat > 1))
        so_far = _apply(so_far, part, piece)

    split = sum(len(_lumps(solid, True)) if rep else 1 for _, _, solid, rep in raw) <= MAX_VIEW_PIECES
    out: list[ViewPiece] = []
    for i, inlay, solid, rep in raw:
        for k, lump in enumerate(_lumps(solid, split and rep)):
            out.append(ViewPiece(part=i, copy=k, inlay=inlay, solid=lump.translate(built.offset)))
    return out
