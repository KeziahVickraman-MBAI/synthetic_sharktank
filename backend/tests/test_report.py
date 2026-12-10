"""The printability report and the STL: what is checked, what blocks a print, what only warns."""

import math

import numpy as np
import pytest
from helpers import build, param, part, program, read_stl, report

from app import cad
from app.report import EST_GRAMS_PER_CM3

REPORT_FIELDS = {
    "printable",
    "watertight",
    "components",
    "fits_bed",
    "bbox_mm",
    "volume_cm3",
    "footprint_mm2",
    "overhang_pct",
    "triangles",
    "est_grams",
    "warnings",
}

CUP_PARAMS = [
    param("body_d", 70, 50, 100, "Body diameter"),
    param("body_h", 80, 50, 120, "Body height"),
    param("wall", 2.4, 1.2, 5, "Wall thickness", step=0.1),
]
CUP_PARTS = [
    part("body", "cylinder", ["body_d", "body_d", "body_h"]),
    # an upright ring that overlaps the wall; its inner half is removed again by the cavity
    part("handle", "torus", ["40", "10"], at=("body_d / 2 + 14", "5", "body_h / 2"), rot=(90, 0, 0)),
    part("cavity", "cylinder", ["body_d - 2*wall", "body_d - 2*wall", "body_h"], op="cut", at=("0", "0", "wall")),
]


def test_report_has_exactly_the_contract_fields():
    r = report(CUP_PARTS, CUP_PARAMS)
    assert set(r) == REPORT_FIELDS
    assert isinstance(r["printable"], bool) and isinstance(r["components"], int) and isinstance(r["triangles"], int)
    assert len(r["bbox_mm"]) == 3 and all(isinstance(w, str) for w in r["warnings"])


def test_hollow_cup_with_a_torus_handle_is_printable():
    r = report(CUP_PARTS, CUP_PARAMS)
    assert r["watertight"] is True
    assert r["components"] == 1
    assert r["fits_bed"] is True
    assert r["printable"] is True
    assert r["bbox_mm"][2] == 80 and r["bbox_mm"][1] == 70 and 70 < r["bbox_mm"][0] < 110  # the handle sticks out on one side
    # hollow: far less plastic than a solid cylinder, a little more than the bare shell
    solid = math.pi * 35**2 * 80 / 1000
    shell = (math.pi * 35**2 * 80 - math.pi * 32.6**2 * 77.6) / 1000
    assert shell < r["volume_cm3"] < shell + 15 < solid
    assert r["footprint_mm2"] == pytest.approx(math.pi * 35**2, rel=0.005)
    assert 0 < r["overhang_pct"] < 15  # only the underside of the handle
    assert r["triangles"] < 40_000
    assert r["est_grams"] == pytest.approx(r["volume_cm3"] * EST_GRAMS_PER_CM3, abs=0.06)
    assert r["warnings"] == []


def test_the_handle_really_is_fused_to_the_cup():
    built = cad.build_program(program(CUP_PARTS, CUP_PARAMS))
    assert built.solid.genus() == 1  # one hole to put a finger through
    inside = [part("probe", "cylinder", ["body_d - 2*wall - 1", "body_d - 2*wall - 1", "body_h - wall - 1"], at=("0", "0", "wall + 0.5"))]
    probe = cad.build_program(program(inside, CUP_PARAMS)).part_solids[0].translate(built.offset)
    assert (built.solid ^ probe).volume() == pytest.approx(0, abs=1e-6)  # nothing left inside the cup


def test_two_disjoint_boxes_are_two_pieces_and_not_printable():
    r = report([part("base", "box", [30, 30, 10]), part("lid", "box", [30, 30, 10], at=(50, 0, 0))])
    assert r["components"] == 2
    assert r["watertight"] is True  # each piece is closed; the problem is that there are two
    assert r["printable"] is False
    assert len(r["warnings"]) >= 1
    assert r["warnings"][0] == 'The result is 2 separate pieces; "lid" does not touch the body (the gap is 20 mm) — overlap parts by at least 1 mm.'


def test_pieces_that_only_just_touch_are_still_separate():
    r = report([part("base", "box", [30, 30, 10]), part("ball", "sphere", [20], at=(0, 0, 10))])
    assert r["components"] == 2 and not r["printable"]
    assert '"ball" does not touch the body (it only just touches)' in r["warnings"][0]


def test_a_cut_that_slices_the_model_apart_is_named():
    r = report([part("bar", "box", [60, 10, 10]), part("slot", "box", [4, 20, 30], op="cut", at=(0, 0, -5))])
    assert r["components"] == 2 and not r["printable"]
    assert 'part 2 "slot" is a cut that slices the model apart' in r["warnings"][0]


def test_several_cuts_and_several_loose_parts_are_summed_up():
    sliced = report([part("bar", "box", [130, 10, 10])] + [part(f"saw {i}", "box", [2, 20, 30], op="cut", at=(-40 + 40 * i, 0, -5)) for i in range(3)])
    assert sliced["components"] == 4
    assert sliced["warnings"][0] == (
        'The result is 4 separate pieces; part 2 "saw 0" and 2 more cuts slice the model apart — make those cuts smaller so the pieces stay joined.'
    )
    scattered = report([part("a", "box", [30, 30, 10])] + [part(name, "box", [20, 20, 10], at=(50 * (i + 1), 0, 0)) for i, name in enumerate("bcde")])
    assert scattered["components"] == 5
    assert scattered["warnings"][0] == 'The result is 5 separate pieces; "b", "c", "d" and 1 more do not touch the body — overlap parts by at least 1 mm.'
    pair = report([part("base", "box", [30, 30, 10]), part("lid", "box", [30, 30, 10], at=(50, 0, 0)), part("knob", "sphere", [10], at=(50, 0, 9))])
    assert pair["warnings"][0] == 'The result is 2 separate pieces; "lid" and "knob" do not touch the body — overlap parts by at least 1 mm.'


def test_only_some_copies_of_a_repeated_part_being_loose_is_said_so():
    r = report([part("hub", "box", [60, 20, 10]), part("pegs", "cylinder", [8, 8, 20], at=(25, 0, 5), repeat=4)])
    assert r["components"] == 3
    assert r["warnings"][0] == 'The result is 3 separate pieces; some copies of "pegs" do not touch the body — overlap parts by at least 1 mm.'


def test_loose_copies_of_a_repeated_part_are_named():
    r = report([part("hub", "cylinder", [20, 20, 10]), part("spokes", "box", [6, 6, 10], at=(30, 0, 0), repeat=5)])
    assert r["components"] == 6 and not r["printable"]
    assert '"spokes" does not touch the body' in r["warnings"][0]


def test_an_enclosed_hollow_is_not_a_second_piece():
    r = report([part("block", "box", [40, 40, 40]), part("bubble", "sphere", [20], op="cut", at=(0, 0, 10))])
    assert r["components"] == 1 and r["watertight"] and r["printable"]
    assert r["volume_cm3"] == pytest.approx(64 - 4 / 3 * math.pi * 10**3 / 1000, rel=0.005)


def test_too_big_for_the_printer_says_by_how_much():
    r = report([part("plank", "box", [232, 100, 20])])
    assert r["fits_bed"] is False and r["printable"] is False
    assert r["warnings"][0] == "Does not fit the 220 × 220 × 250 mm printer: X is 232 mm (12 mm too wide)."
    tall = report([part("tower", "box", [100, 230, 300.5])])
    assert tall["warnings"][0] == "Does not fit the 220 × 220 × 250 mm printer: Y is 230 mm (10 mm too deep), Z is 300.5 mm (50.5 mm too tall)."
    assert report([part("plate", "box", [220, 220, 250])])["fits_bed"] is True  # exactly the printer volume fits


def test_no_flat_base_blocks_printing():
    ball = report([part("ball", "sphere", [40])])
    assert ball["footprint_mm2"] == 0 and ball["printable"] is False
    assert "Nothing flat touches the print bed" in ball["warnings"][0]
    pin = report([part("pin", "box", [5, 5, 10])])  # 25 mm2 is under the 60 mm2 minimum
    assert pin["footprint_mm2"] == 25 and pin["printable"] is False
    assert "Only 25 mm² touches the print bed" in pin["warnings"][0]
    assert report([part("tile", "box", [10, 6, 3])])["printable"] is True  # exactly 60 mm2 is enough


def test_tall_and_narrow_is_a_warning_not_a_block():
    r = report([part("tower", "box", [10, 10, 60])])  # 60 mm high > 4 x sqrt(100 mm2)
    assert r["printable"] is True
    assert any("may tip over; add a wider base or a brim" in w for w in r["warnings"])
    assert not any("tip over" in w for w in report([part("tower", "box", [10, 10, 40])])["warnings"])  # exactly 4x is fine


def test_overhangs_are_measured_and_warned_about():
    mushroom = report([part("stem", "cylinder", [20, 20, 30]), part("cap", "cylinder", [80, 80, 10], at=(0, 0, 29))])
    under_cap = math.pi * (40**2 - 10**2)
    total = 2 * math.pi * 40**2 + 2 * math.pi * 40 * 10 + 2 * math.pi * 10 * 29
    assert mushroom["overhang_pct"] == pytest.approx(100 * under_cap / total, abs=0.5)
    assert mushroom["printable"] is True
    assert any("needs supports" in w for w in mushroom["warnings"])
    assert report([part("block", "box", [30, 30, 30])])["overhang_pct"] == 0  # the face on the bed does not count
    assert report([part("cone", "cylinder", [10, 40, 15])])["overhang_pct"] == 0  # exactly 45 degrees is allowed
    assert report([part("funnel", "cylinder", [10, 60, 15])])["overhang_pct"] > 40  # flaring out faster than 45 degrees


def test_thin_wall_parameters_are_warned_about():
    thin = [param("wall", 0.8, 0.4, 5, "Wall thickness", step=0.1), param("lid_thickness", 1.0, 0.5, 4, "Lid thickness", step=0.1)]
    block = [part("block", "box", ["40", "40", "20 + wall + lid_thickness"])]
    warnings = report(block, thin)["warnings"]
    assert 'Walls thinner than 1.2 mm may not print: "Wall thickness" is 0.8 mm.' in warnings
    assert 'Walls thinner than 1.2 mm may not print: "Lid thickness" is 1 mm.' in warnings
    assert report(block, thin)["printable"] is True
    assert report(block, thin, {"wall": 1.2, "lid_thickness": 2})["warnings"] == []


def test_blocking_problems_come_before_advice():
    r = report(
        [part("tower", "box", [10, 10, 300]), part("spare", "box", [10, 10, 10], at=(40, 0, 0))],
        [param("wall", 0.5, 0.4, 3)],
    )
    kinds = ["separate pieces" in r["warnings"][0], "Does not fit" in r["warnings"][1], "thinner than" in r["warnings"][2], "tip over" in r["warnings"][3]]
    assert kinds == [True, True, True, True]


# ---------- the STL ----------


def test_stl_is_valid_binary_with_outward_normals():
    result = build(program(CUP_PARTS, CUP_PARAMS))
    normals, corners = read_stl(result["stl_b64"])  # also checks size == 84 + 50 x triangles
    assert len(corners) == result["report"]["triangles"]

    # stored normals are unit length and agree with the corner order (right-hand rule)
    cross = np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0])
    assert np.allclose(np.linalg.norm(normals, axis=1), 1, atol=1e-5)
    assert np.allclose(normals, cross / np.linalg.norm(cross, axis=1, keepdims=True), atol=1e-4)

    # outward-facing: the signed volume enclosed by the triangles is positive and equals the solid's volume
    signed = np.einsum("ij,ij->i", corners[:, 0], np.cross(corners[:, 1], corners[:, 2])).sum() / 6
    assert signed / 1000 == pytest.approx(result["report"]["volume_cm3"], rel=1e-4)

    # centred on X and Y, sitting on z = 0
    low, high = corners.reshape(-1, 3).min(axis=0), corners.reshape(-1, 3).max(axis=0)
    assert low[2] == pytest.approx(0, abs=1e-6)
    assert (low[:2] + high[:2]) / 2 == pytest.approx([0, 0], abs=1e-4)
    assert (high - low) == pytest.approx(result["report"]["bbox_mm"], abs=0.01)


def test_every_normal_of_a_box_points_away_from_its_centre():
    normals, corners = read_stl(build(program([part("block", "box", [20, 30, 40])]))["stl_b64"])
    centre = np.array([0, 0, 20])
    assert len(normals) == 12
    assert (np.einsum("ij,ij->i", normals, corners.mean(axis=1) - centre) > 0).all()
