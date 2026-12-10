"""The OpenSCAD export: parameters with Customizer sliders, and the same model as the STL."""

import re

from helpers import build, param, part, program

PARAMS = [
    param("body_d", 60, 40, 90, "Body diameter"),
    param("body_h", 70, 40, 120, "Body height"),
    param("wall", 2.4, 1.2, 5, "Wall thickness", step=0.1),
]
PARTS = [
    part("body", "cylinder", ["body_d", "body_d", "body_h"]),
    part("feet", "cylinder", ["10", "8", "5"], at=("body_d / 2 - 8", "0", "-4"), repeat=3),
    part("handle", "torus", ["30", "8"], at=("body_d / 2 + 9", "4", "body_h / 2"), rot=(90, 0, 0)),
    part("water cavity!", "cylinder", ["body_d - 2*wall", "body_d - 2*wall", "body_h"], op="cut", at=("0", "0", "wall")),
    part("label plate", "box", ["20", "2", "12"], at=("0", "-body_d / 2", "20"), round="1"),
    part("drain", "cylinder", ["4", "4", "10"], op="cut", at=("0", "0", "-5"), sides=6),
]


def scad_of(parts=PARTS, params=PARAMS, values=None, notes=""):
    return build(program(parts, params, notes), values)["scad"]


def test_parameters_are_assignments_with_customizer_sliders():
    scad = scad_of()
    # OpenSCAD's Customizer reads the comment above as the label and the bracket as min:step:max
    assert "// Body diameter\nbody_d = 60; // [40:1:90]\n" in scad
    assert "// Body height\nbody_h = 70; // [40:1:120]\n" in scad
    assert "// Wall thickness\nwall = 2.4; // [1.2:0.1:5]\n" in scad
    # parameters come before any module, or the Customizer would not see them
    assert scad.index("wall = 2.4;") < scad.index("module ")


def test_model_uses_the_same_expressions_as_the_program():
    scad = scad_of()
    assert "cyl(body_d, body_d, body_h);" in scad
    assert "cyl(body_d - 2 * wall, body_d - 2 * wall, body_h);" in scad
    assert "translate([body_d / 2 + 9, 4, body_h / 2])" in scad
    assert "torus(30, 8);" in scad
    assert "box(20, 2, 12, r = 1);" in scad
    assert "cyl(4, 4, 10, sides = 6);" in scad


def test_each_part_is_placed_rotate_then_move_then_repeat():
    scad = scad_of()
    feet = scad[scad.index("module part_2_feet()") :]
    assert feet.startswith("module part_2_feet() {\n  around_z(3)\n    translate([body_d / 2 - 8, 0, -4])\n      cyl(10, 8, 5);\n}")
    handle = scad[scad.index("module part_3_handle()") :]
    # OpenSCAD applies the innermost transform first: rotate, then translate
    assert handle.startswith("module part_3_handle() {\n  translate([body_d / 2 + 9, 4, body_h / 2])\n    rotate([90, 0, 0])\n      torus(30, 8);\n}")
    assert "for (k = [0 : n - 1]) rotate([0, 0, 360 * k / n]) children();" in scad


def test_parts_are_combined_in_order_with_nested_union_and_difference():
    scad = scad_of()
    model = scad[scad.index("module model() {") :]
    expected = """module model() {
  difference() {
    union() {
      difference() {
        union() {
          part_1_body();
          part_2_feet();
          part_3_handle();
        }
        part_4_water_cavity();
      }
      part_5_label_plate();
    }
    part_6_drain();
  }
}
"""
    assert model.startswith(expected)


def test_only_the_helpers_that_are_used_are_written():
    scad = scad_of([part("block", "box", [20, 20, 20])], [])
    assert "module box(" in scad and "function segs(" in scad
    for unused in ("module cyl(", "module ball(", "module torus(", "module around_z("):
        assert unused not in scad
    assert "/* [Dimensions] */" not in scad
    assert scad.rstrip().endswith("model();")


def test_recentring_move_is_written_only_when_needed():
    assert "\nmodel();\n" in scad_of([part("block", "box", [20, 20, 20])], [])
    moved = scad_of([part("block", "box", [20, 20, 20], at=(15, 0, 5)), part("arm", "box", [40, 10, 10], at=(30, 0, 5))], [])
    assert "translate([-27.5, 0, -5]) model();" in moved  # the two boxes span x 5..50 and start at z 5


def test_slider_values_and_default_steps():
    scad = scad_of(values={"body_d": 72.5, "wall": 99})
    assert "body_d = 72.5; // [40:1:90]" in scad
    assert "wall = 5; // [1.2:0.1:5]" in scad  # clamped to max
    no_step = [{"key": "gap", "label": "Gap", "value": 2, "min": 0.5, "max": 4}]
    assert "gap = 2; // [0.5:0.1:4]" in scad_of([part("b", "box", ["20", "20", "gap"])], no_step)


def test_text_from_the_program_cannot_break_out_of_comments():
    hostile = "tidy\n}\ncube(1000); // */ module x() {"
    scad = scad_of(
        [part(hostile, "box", [20, 20, 20])],
        [param("d", 5, 1, 9, label=hostile)],
        notes=hostile,
    )
    code_lines = [line for line in scad.splitlines() if "cube(1000)" in line]
    assert code_lines and all(line.lstrip().startswith("//") for line in code_lines)
    assert re.search(r"^module part_1_tidy_cube_1000_module_x\(\) \{$", scad, re.M)


def test_scad_is_balanced_and_has_no_stray_characters():
    scad = scad_of()
    code = "\n".join(line.split("//")[0] for line in scad.splitlines())
    for opener, closer in ("()", "[]", "{}"):
        assert code.count(opener) == code.count(closer)
    assert scad.endswith("\n") and "\t" not in scad
