"""The model taken apart for the viewer: /cad/parts and cad.view_pieces."""

from fastapi.testclient import TestClient
from helpers import part, program, read_stl

from app import cad, main

client = TestClient(main.app)


def _puck() -> dict:
    return program(
        [
            part("body", "cylinder", [60, 60, 20]),
            part("light ring", "torus", [40, 4], op="cut", at=("0", "0", "18")),
            part("button", "cylinder", [20, 20, 6], at=("0", "0", "16")),
            part("mic holes", "cylinder", [2, 2, 30], op="cut", at=("25", "0", "-1"), repeat=4),
            part("bead", "sphere", [6], at=("34", "0", "7"), repeat=3),
        ]
    )


def test_pieces_partition_the_model_and_keep_the_cuts():
    built = cad.build_program(_puck())
    pieces = cad.view_pieces(built, {1}, soft=False)
    by_part = {}
    for p in pieces:
        by_part.setdefault((p.part, p.inlay), []).append(p)
    assert set(by_part) == {(0, False), (1, True), (2, False), (4, False)}
    assert len(by_part[(4, False)]) == 3  # one piece per copy of a repeated part
    solid = sum(p.solid.volume() for p in pieces if not p.inlay)
    assert abs(solid - built.solid.volume()) < 1.0  # the added pieces are the model, no more, no less
    # the button owns the region it covers, so the body has a socket under it
    body = by_part[(0, False)][0].solid
    assert body.volume() < cad.build_program(program([part("body", "cylinder", [60, 60, 20])])).solid.volume() - 1000
    # the light ring inlay is only what the cut removed from the body, inside the body's outline
    ring = by_part[(1, True)][0].solid
    assert 0 < ring.volume() < 3.1416 * 40 * 3.1416 * 4  # less than the whole torus
    assert ring.bounding_box()[5] <= built.solid.bounding_box()[5] + 1e-6


def test_parts_endpoint_returns_one_stl_per_piece_in_the_print_frame():
    body = client.post("/cad/parts", json={"program": _puck(), "inlays": [1]}).json()
    pieces = body["pieces"]
    assert {(p["part"], p["inlay"]) for p in pieces} == {(0, False), (1, True), (2, False), (4, False)}
    zs = [read_stl(p["stl_b64"])[1][:, :, 2].min() for p in pieces]
    assert min(zs) >= -1e-4  # same frame as the printed STL: nothing below the bed


def test_parts_endpoint_explains_a_bad_program():
    response = client.post("/cad/parts", json={"program": program([part("hole", "box", [1, 1, 1], op="cut")])})
    assert response.status_code == 422 and response.json()["errors"]


def test_the_finished_look_rounds_edges_but_keeps_the_size():
    built = cad.build_program(_puck())
    sharp = [p for p in cad.view_pieces(built, {1}, soft=False) if p.part == 0][0].solid
    soft = [p for p in cad.view_pieces(built, {1}) if p.part == 0][0].solid
    for a, b in zip(sharp.bounding_box(), soft.bounding_box()):
        assert abs(a - b) < 0.05  # same outside size…
    assert soft.volume() < sharp.volume() - 50  # …with the edges taken off
