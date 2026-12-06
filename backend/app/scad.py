"""Writing a shape program as OpenSCAD source.

The file reproduces what cad.py builds: shapes sitting on their bases, rotation about X then
Y then Z, the move, copies around the Z axis, and parts applied strictly in order (add =
union, cut = difference). Parameters are plain assignments at the top with OpenSCAD
Customizer annotations, so they show up as sliders in OpenSCAD (Window > Customizer):

    // Body diameter
    body_d = 60; // [40:1:90]

OpenSCAD reads the comment on the line above as the slider's label and the bracket after the
value as min:step:max. The model below uses the same expressions as the program, so moving
a slider in OpenSCAD changes the shape exactly as it does in the app.
"""

from __future__ import annotations

import re

from .cad import ROUND_MARGIN, Built, Part
from .expr import Expr, format_number, quote

_HELPERS = {
    "segs": """\
// Edges on a circle of diameter d: smooth on big curves, light on small ones.
function segs(d) = d >= 30 ? 64 : d >= 12 ? 48 : d >= 5 ? 32 : 24;
""",
    "box": f"""\
// Box, centred in X and Y. r > 0 rounds the four vertical edges.
module box(x, y, z, r = 0) {{
  rr = max(0, min(r, min(x, y) / 2 - {format_number(ROUND_MARGIN)}));
  if (rr > 0)
    linear_extrude(height = z)
      hull()
        for (sx = [-1, 1], sy = [-1, 1])
          translate([sx * (x / 2 - rr), sy * (y / 2 - rr)]) circle(r = rr, $fn = segs(2 * rr));
  else
    translate([-x / 2, -y / 2, 0]) cube([x, y, z]);
}}
""",
    "cylinder": """\
// Cylinder along Z: bottom diameter d1, top diameter d2 (0 makes a cone), height h.
// sides = 0 is round; 3 to 12 makes a prism with that many sides.
module cyl(d1, d2, h, sides = 0) {
  cylinder(d1 = d1, d2 = d2, h = h, $fn = sides >= 3 ? sides : segs(max(d1, d2)));
}
""",
    "sphere": """\
// Sphere of diameter d, resting on the origin.
module ball(d) {
  translate([0, 0, d / 2]) sphere(d = d, $fn = segs(d));
}
""",
    "torus": """\
// Torus lying flat on z = 0. ring_d is measured to the centre of the tube; tube_d is how thick the tube is.
module torus(ring_d, tube_d) {
  translate([0, 0, tube_d / 2])
    rotate_extrude($fn = segs(ring_d + tube_d))
      intersection() {
        translate([ring_d / 2, 0]) circle(d = tube_d, $fn = segs(tube_d));
        translate([0, -tube_d]) square([ring_d + tube_d, 2 * tube_d]); // keep the side away from the axis
      }
}
""",
    "around_z": """\
// n copies spaced evenly around the vertical (Z) axis.
module around_z(n) {
  for (k = [0 : n - 1]) rotate([0, 0, 360 * k / n]) children();
}
""",
}


def _module_name(part: Part) -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", part.name.lower()).strip("_")[:32].strip("_")
    return f"part_{part.index}_{slug}" if slug else f"part_{part.index}"


def _vector(exprs: list[Expr]) -> str:
    return "[" + ", ".join(expr.scad() for expr in exprs) + "]"


def _is_zero(exprs: list[Expr]) -> bool:
    """True only when all three are the literal 0 (an expression that happens to be 0 now may not stay 0)."""
    return all(expr.scad() == "0" for expr in exprs)


def _shape_call(part: Part) -> str:
    args = [expr.scad() for expr in part.size]
    if part.shape == "box":
        if part.round is not None and part.round.scad() != "0":
            args.append(f"r = {part.round.scad()}")
        return f"box({', '.join(args)});"
    if part.shape == "cylinder":
        if part.sides >= 3:
            args.append(f"sides = {part.sides}")
        return f"cyl({', '.join(args)});"
    if part.shape == "sphere":
        return f"ball({args[0]});"
    return f"torus({', '.join(args)});"


def _part_module(part: Part) -> list[str]:
    copies = f", {part.repeat} copies around the Z axis" if part.repeat > 1 else ""
    title = f"{part.name} " if part.name else ""
    lines = [f"// Part {part.index}: {title}({part.op}){copies}", f"module {_module_name(part)}() {{"]
    steps = []  # outermost first, which is the last thing applied
    if part.repeat > 1:
        steps.append(f"around_z({part.repeat})")
    if not _is_zero(part.at):
        steps.append(f"translate({_vector(part.at)})")
    if not _is_zero(part.rot):
        steps.append(f"rotate({_vector(part.rot)})")
    steps.append(_shape_call(part))
    lines += [f"{'  ' * (depth + 1)}{step}" for depth, step in enumerate(steps)]
    lines.append("}")
    return lines


def _assembly(parts: list[Part]) -> list[str]:
    """Nested union() / difference() blocks that apply the parts in order."""
    tree: object = None  # a module call (str) or (operator, [children])
    run_op, run = "", []

    def close_run() -> None:
        nonlocal tree, run
        if not run:
            return
        if tree is None:
            tree = run[0] if len(run) == 1 else ("union", run)
        else:
            tree = ("union" if run_op == "add" else "difference", [tree, *run])
        run = []

    for part in parts:
        if part.op != run_op:
            close_run()
            run_op = part.op
        run.append(f"{_module_name(part)}();")
    close_run()

    def render(node: object, depth: int) -> list[str]:
        pad = "  " * depth
        if isinstance(node, str):
            return [pad + node]
        operator, children = node  # type: ignore[misc]
        lines = [f"{pad}{operator}() {{"]
        for child in children:
            lines += render(child, depth + 1)
        return lines + [pad + "}"]

    return render(tree, 1)


def scad_source(built: Built) -> str:
    """The built program as a readable, self-contained .scad file."""
    program = built.program
    out = [
        "// Parametric model from Deep Tank. Units: millimetres.",
        "// Open in OpenSCAD (openscad.org) and choose Window > Customizer to get the sliders.",
    ]
    if program.notes.strip():
        out.append(f"// Notes: {quote(program.notes, 300)}")
    out.append("")

    if program.params:
        out.append("/* [Dimensions] */")
        for param in program.params:
            out.append(f"// {param.label}")
            slider = ":".join(format_number(n) for n in (param.min, param.step, param.max))
            out.append(f"{param.key} = {format_number(param.value)}; // [{slider}]")
        out.append("")

    used = {part.shape for part in program.parts}
    helpers = ["segs"] + [shape for shape in ("box", "cylinder", "sphere", "torus") if shape in used]
    if any(part.repeat > 1 for part in program.parts):
        helpers.append("around_z")
    out.append("// ---- Shapes: each sits on its base (centre of the bottom face at the origin, growing up +Z) ----")
    out.append("")
    for name in helpers:
        out += _HELPERS[name].splitlines() + [""]

    out.append("// ---- Parts ----")
    out.append("")
    for part in program.parts:
        out += _part_module(part) + [""]

    out.append("// ---- The model: parts applied in order (add = union, cut = difference) ----")
    out.append("")
    out.append("module model() {")
    out += _assembly(program.parts)
    out.append("}")
    out.append("")

    move = [round(value, 4) + 0.0 for value in built.offset]  # + 0.0 turns -0.0 into 0.0
    if any(abs(value) >= 1e-4 for value in move):
        out.append("// Centred on X and Y and sitting on z = 0. The move was measured for the values above:")
        out.append("// after changing one, the model may sit a little off centre, but its shape is still right.")
        out.append(f"translate([{', '.join(format_number(value) for value in move)}]) model();")
    else:
        out.append("model();")
    return "\n".join(out) + "\n"
