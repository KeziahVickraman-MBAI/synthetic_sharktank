"""Geometry: each shape against its textbook size and volume, then the order of operations."""

import math

import pytest
from helpers import build, param, part, program, report

from app import cad


def placed_bbox(spec):
    """Bounding box of one part exactly where the program puts it (before the model is re-centred)."""
    built = cad.build_program(program([spec]))
    return [round(v, 3) for v in built.part_solids[0].bounding_box()]


# ---------- each shape: bounding box and volume ----------


def test_box_is_exact():
    r = report([part("block", "box", [20, 30, 40])])
    assert r["bbox_mm"] == [20, 30, 40]
    assert r["volume_cm3"] == pytest.approx(24.0)
    assert r["footprint_mm2"] == pytest.approx(600.0)
    assert r["triangles"] == 12


def test_box_sits_on_its_base_centred_in_x_and_y():
    assert placed_bbox(part("block", "box", [20, 30, 40])) == [-10, -15, 0, 10, 15, 40]


def test_rounded_box_loses_its_four_corners():
    r = report([part("tray", "box", [40, 30, 12], round=6)])
    assert r["bbox_mm"] == [40, 30, 12]
    exact = (40 * 30 - (4 - math.pi) * 6**2) * 12 / 1000
    assert r["volume_cm3"] == pytest.approx(exact, rel=0.005)
    assert r["volume_cm3"] < 40 * 30 * 12 / 1000


def test_round_is_clamped_to_just_under_half_the_smaller_side():
    huge = report([part("pill", "box", [40, 20, 10], round=500)])
    assert huge["bbox_mm"] == [40, 20, 10]
    stadium = (20 * 20 + math.pi * 10**2) * 10 / 1000  # a 20 mm straight middle and two half circles
    assert huge["volume_cm3"] == pytest.approx(stadium, rel=0.01)
    assert report([part("block", "box", [40, 20, 10], round=-3)])["volume_cm3"] == pytest.approx(8.0)  # negative = sharp


def test_cylinder():
    r = report([part("can", "cylinder", [40, 40, 50])])
    assert r["bbox_mm"] == [40, 40, 50]
    assert r["volume_cm3"] == pytest.approx(math.pi * 20**2 * 50 / 1000, rel=0.005)
    assert r["footprint_mm2"] == pytest.approx(math.pi * 20**2, rel=0.005)
    assert placed_bbox(part("can", "cylinder", [40, 40, 50])) == [-20, -20, 0, 20, 20, 50]


def test_cone_and_tapered_cylinder():
    cone = report([part("cone", "cylinder", [40, 0, 30])])
    assert cone["bbox_mm"] == [40, 40, 30]
    assert cone["volume_cm3"] == pytest.approx(math.pi * 20**2 * 30 / 3 / 1000, rel=0.005)
    taper = report([part("cup", "cylinder", [40, 20, 30])])
    assert taper["volume_cm3"] == pytest.approx(math.pi * 30 / 3 * (20**2 + 20 * 10 + 10**2) / 1000, rel=0.005)


def test_prism_has_flat_sides():
    hexagon = report([part("nut", "cylinder", [40, 40, 10], sides=6)])
    assert hexagon["bbox_mm"] == pytest.approx([40, 40 * math.sin(math.radians(60)), 10], abs=0.01)  # across corners, across flats
    assert hexagon["volume_cm3"] == pytest.approx(3 * math.sqrt(3) / 2 * 20**2 * 10 / 1000, rel=1e-4)
    assert hexagon["triangles"] == 20
    triangle = report([part("wedge", "cylinder", [40, 40, 10], sides=3)])
    assert triangle["volume_cm3"] == pytest.approx(3 * math.sqrt(3) / 4 * 20**2 * 10 / 1000, rel=1e-4)


def test_sphere_rests_on_the_origin():
    r = report([part("ball", "sphere", [40])])
    assert r["bbox_mm"] == [40, 40, 40]
    assert r["volume_cm3"] == pytest.approx(4 / 3 * math.pi * 20**3 / 1000, rel=0.01)
    assert placed_bbox(part("ball", "sphere", [40])) == [-20, -20, 0, 20, 20, 40]


def test_torus_lies_flat():
    r = report([part("ring", "torus", [60, 12])])
    assert r["bbox_mm"] == [72, 72, 12]
    assert r["volume_cm3"] == pytest.approx(2 * math.pi**2 * 30 * 6**2 / 1000, rel=0.01)
    assert placed_bbox(part("ring", "torus", [60, 12])) == [-36, -36, 0, 36, 36, 12]


def test_torus_with_a_tube_fatter_than_its_ring_is_still_a_solid():
    r = report([part("blob", "torus", [10, 30])])
    assert r["watertight"] and r["components"] == 1
    assert r["bbox_mm"] == [40, 40, 30]


def test_meshes_stay_light():
    assert report([part("ball", "sphere", [80])])["triangles"] <= 2100
    assert report([part("ring", "torus", [80, 20])])["triangles"] <= 6200
    assert report([part("pin", "sphere", [4])])["triangles"] < 400  # small features get fewer segments


# ---------- rotate, then move ----------


def test_rotation_is_about_the_base_centre():
    # A 30 mm post turned 90 degrees about Y lies along +X, still starting at the origin.
    assert placed_bbox(part("post", "cylinder", [10, 10, 30], rot=(0, 90, 0))) == [0, -5, -5, 30, 5, 5]
    # Turned 90 degrees about X it points along -Y.
    assert placed_bbox(part("post", "cylinder", [10, 10, 30], rot=(90, 0, 0))) == [-5, -30, -5, 5, 0, 5]


def test_rotation_order_is_x_then_y_then_z():
    block = [10, 20, 30]
    # X first: the box tips back to span y -30..0, z -10..10. Y second: x and z swap.
    assert placed_bbox(part("b", "box", block, rot=(90, 90, 0))) == [-10, -30, -5, 10, 0, 5]
    # (Y first, then X, would give [0, -5, -10, 30, 5, 10].)
    # Z last: a quarter turn about the vertical axis swaps x and y.
    assert placed_bbox(part("b", "box", block, rot=(90, 90, 90))) == [0, -10, -5, 30, 10, 5]


def test_move_happens_after_rotation():
    spec = part("post", "cylinder", [10, 10, 30], rot=(0, 90, 0), at=(100, 20, 3))
    assert placed_bbox(spec) == [100, 15, -2, 130, 25, 8]


# ---------- repeat ----------


def test_repeat_makes_evenly_spaced_copies_around_z():
    single = part("peg", "cylinder", [6, 6, 10], at=(20, 0, 0))
    built = cad.build_program(program([{**single, "repeat": 3}]))
    x0, y0, z0, x1, y1, z1 = built.part_solids[0].bounding_box()
    # copies at 0, 120 and 240 degrees: (20, 0), (-10, 17.32), (-10, -17.32)
    assert (x0, x1) == pytest.approx((-13, 23), abs=0.01)
    assert (y0, y1) == pytest.approx((-17.32 - 3, 17.32 + 3), abs=0.01)
    assert built.part_solids[0].volume() == pytest.approx(3 * cad.build_program(program([single])).solid.volume(), rel=1e-6)

    four = report([{**single, "repeat": 4}])
    assert four["components"] == 4 and four["bbox_mm"] == [46, 46, 10]


def test_repeat_copies_join_a_body_into_one_piece():
    r = report(
        [
            part("plate", "cylinder", [60, 60, 4]),
            part("pegs", "cylinder", [6, 6, 12], at=(20, 0, 3), repeat=6),
        ]
    )
    assert r["components"] == 1 and r["printable"]
    assert r["bbox_mm"] == [60, 60, 15]


def test_repeat_of_zero_or_one_is_a_single_part():
    base = part("peg", "cylinder", [6, 6, 10], at=(20, 0, 0))
    volumes = {report([{**base, "repeat": n}])["volume_cm3"] for n in (0, 1)}
    assert len(volumes) == 1


# ---------- parts are applied strictly in order ----------


def test_add_and_cut_are_applied_in_order():
    block = part("block", "box", [40, 40, 20])
    hole = part("hole", "cylinder", [10, 10, 30], op="cut", at=(0, 0, -5))
    plug = part("plug", "cylinder", [10, 10, 20])
    drilled = report([block, plug, hole])  # the plug is added, then drilled out with the hole
    filled = report([block, hole, plug])  # the hole is drilled, then the plug fills it again
    assert filled["volume_cm3"] == pytest.approx(32.0, rel=1e-3)
    assert drilled["volume_cm3"] == pytest.approx(32.0 - math.pi * 5**2 * 20 / 1000, rel=0.005)


def test_model_is_centred_and_dropped_onto_the_bed():
    built = cad.build_program(program([part("block", "box", [20, 30, 40], at=(100, -50, 7))]))
    assert [round(v, 6) for v in built.solid.bounding_box()] == [-10, -15, 0, 10, 15, 40]
    assert built.offset == pytest.approx((-100, 50, -7))


# ---------- parameters and slider values ----------

SLIDER = [param("d", 20, 10, 40, "Diameter"), param("h", 30, 10, 60, "Height")]
POST = [part("post", "cylinder", ["d", "d", "h"])]


def test_values_override_the_defaults():
    assert report(POST, SLIDER)["bbox_mm"] == [20, 20, 30]
    assert report(POST, SLIDER, {"d": 32})["bbox_mm"] == [32, 32, 30]
    assert report(POST, SLIDER, {"d": 32, "h": 12.5})["bbox_mm"] == [32, 32, 12.5]


def test_values_are_clamped_to_min_and_max():
    assert report(POST, SLIDER, {"d": 500})["bbox_mm"] == [40, 40, 30]
    assert report(POST, SLIDER, {"d": -3, "h": 0})["bbox_mm"] == [10, 10, 10]


def test_unknown_keys_and_non_numbers_are_ignored():
    assert report(POST, SLIDER, {"nope": 99, "d": "wide", "h": None})["bbox_mm"] == [20, 20, 30]


def test_a_default_outside_its_own_range_is_clamped_too():
    assert report(POST, [param("d", 99, 10, 40), param("h", 30, 10, 60)])["bbox_mm"] == [40, 40, 30]


def test_slider_values_show_up_in_the_scad():
    scad = build(program(POST, SLIDER), {"d": 500})["scad"]
    assert "d = 40; // [10:1:40]" in scad
