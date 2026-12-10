"""The HTTP surface, through FastAPI's TestClient (no server, no embedding model needed)."""

import pytest
from fastapi.testclient import TestClient
from helpers import param, part, program, read_stl

from app import main

client = TestClient(main.app)  # not used as a context manager, so the embedding model is not loaded


def test_health():
    body = client.get("/health").json()
    assert set(body) == {"ok", "embed_engine", "cad_engine"}
    assert body["ok"] is True
    assert body["cad_engine"].startswith("manifold3d ")
    assert body["embed_engine"] in (None, "bge-small-en-v1.5")


def test_build_returns_stl_scad_and_report():
    prog = program([part("post", "cylinder", ["d", "d", "30"])], [param("d", 20, 10, 40, "Diameter")])
    response = client.post("/cad/build", json={"program": prog, "values": {"d": 30}})
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"stl_b64", "scad", "report"}
    _, corners = read_stl(body["stl_b64"])
    assert len(corners) == body["report"]["triangles"]
    assert body["report"]["bbox_mm"] == [30, 30, 30] and body["report"]["printable"] is True
    assert "d = 30; // [10:1:40]" in body["scad"]


def test_values_are_optional():
    prog = program([part("block", "box", [10, 10, 10])])
    assert client.post("/cad/build", json={"program": prog}).status_code == 200


def test_invalid_program_is_a_422_that_names_the_part():
    prog = program(
        [
            part("body", "cylinder", ["body_d", "body_d", "80"]),
            part("cavity", "cylinder", ["body_d - 2*wal", "body_d - 2*wal", "80"], op="cut", at=(0, 0, 2)),
            part("handle", "torus", ["30", "8", "4"]),
        ],
        [param("body_d", 60, 40, 90), param("wall", 2, 1.2, 5)],
    )
    response = client.post("/cad/build", json={"program": prog})
    assert response.status_code == 422
    body = response.json()
    assert set(body) == {"error", "errors"}
    assert body["errors"] == [
        'part 2 "cavity": size[0] (bottom diameter): unknown name "wal" in expression "body_d - 2*wal" — did you mean "wall"? Known names: body_d, wall',
        'part 2 "cavity": size[1] (top diameter): unknown name "wal" in expression "body_d - 2*wal" — did you mean "wall"? Known names: body_d, wall',
        'part 3 "handle": size needs 2 entries for a torus, got 3 — use [ring diameter, tube diameter]',
    ]
    assert body["error"].startswith('The shape program could not be built: part 2 "cavity": ')
    assert body["error"].endswith("(and 2 more)")


@pytest.mark.parametrize(
    "bad_part, fragment",
    [
        ({"op": "cut"}, 'part 1 "base": the first part must be "add"'),
        ({"op": "subtract"}, 'part 1 "base": op must be "add" or "cut", got \'subtract\''),
        ({"shape": "cone"}, "part 1 \"base\": unknown shape 'cone' — use box, cylinder, sphere or torus (for a cone, use a cylinder with a top diameter of 0)"),
        ({"size": ["20", "0", "5"]}, 'part 1 "base": size[1] (y size) must be greater than 0, got 0'),
        ({"size": ["20", "5 - d", "5"]}, 'part 1 "base": size[1] (y size) must be greater than 0, got -5 from "5 - d"'),
        ({"size": ["20", "20 / (d - 10)", "5"]}, 'part 1 "base": size[1] (y size): division by zero in expression "20 / (d - 10)"'),
        ({"size": ["20", "__import__('os').getcwd()", "5"]}, 'part 1 "base": size[1] (y size): only min(), max(), abs() and sqrt() can be called'),
        ({"size": "20"}, 'part 1 "base": size must be a list of expressions [x size, y size, z size]'),
        ({"at": ["0", "0"]}, 'part 1 "base": at needs 3 entries [x, y, z], got 2'),
        ({"rot": ["0", "spin", "0"]}, 'part 1 "base": rot[1] (y): unknown name "spin" in expression "spin" — known names: d'),
        ({"repeat": 25}, 'part 1 "base": repeat must be a whole number from 1 to 24, got 25'),
        ({"repeat": 2.5}, 'part 1 "base": repeat must be a whole number from 1 to 24, got 2.5'),
        ({"round": "soft"}, 'part 1 "base": round: unknown name "soft"'),
        ({"shape": "cylinder", "sides": 2}, 'part 1 "base": sides must be 0 for a round cylinder, or a whole number from 3 to 12 for a prism, got 2'),
        ({"shape": "cylinder", "size": ["20", "-1", "5"]}, 'part 1 "base": size[1] (top diameter) must be 0 or more, got -1'),
        ({"shape": "sphere"}, 'part 1 "base": size needs 1 entry for a sphere, got 3 — use [diameter]'),
    ],
)
def test_each_kind_of_mistake_gets_a_specific_message(bad_part, fragment):
    prog = program([{**part("base", "box", ["20", "20", "5"]), **bad_part}], [param("d", 10, 5, 20)])
    response = client.post("/cad/build", json={"program": prog})
    assert response.status_code == 422
    errors = response.json()["errors"]
    assert any(fragment in error for error in errors), errors


@pytest.mark.parametrize(
    "prog, fragment",
    [
        ({"params": [], "parts": []}, 'the program has no parts — add at least one "add" part'),
        ({"params": []}, "parts must be a list of parts"),
        ({"parts": [part("b", "box", [1, 1, 1])]}, "params must be a list of parameters"),
        ("a string", "the program must be an object with params, parts and notes"),
        (program([part("b", "box", [9, 9, 9])] * 25), "the program has 25 parts; the limit is 24"),
        (program([part("b", "box", [9, 9, 9])], [param(f"p{i}", 1, 0, 2) for i in range(9)]), "the program has 9 parameters; the limit is 8"),
        (program([part("b", "box", [9, 9, 9])], [param("body-d", 1, 0, 2)]), "parameter 1: key must be a short snake_case name such as body_d, got 'body-d'"),
        (program([part("b", "box", [9, 9, 9])], [param("max", 1, 0, 2)]), 'parameter "max": "max" is a reserved word and cannot be a key — try max_mm'),
        (program([part("b", "box", [9, 9, 9])], [param("d", 1, 0, 2), param("d", 1, 0, 2)]), 'parameter "d": this key is used twice'),
        (program([part("b", "box", [9, 9, 9])], [param("d", 1, 5, 2)]), 'parameter "d": min (5) is greater than max (2)'),
        (program([part("b", "box", [9, 9, 9])], [{"key": "d", "label": "D", "value": "1", "min": 0, "max": 2}]), "parameter \"d\": value must be a number, got '1'"),
        (program([part("b", "box", [9, 9, 9]), "not a part"]), "part 2: must be an object with name, op, shape, size, at and rot"),
    ],
)
def test_problems_with_the_program_as_a_whole(prog, fragment):
    response = client.post("/cad/build", json={"program": prog})
    assert response.status_code == 422
    assert any(fragment in error for error in response.json()["errors"]), response.json()["errors"]


def test_every_problem_is_reported_at_once():
    prog = program(
        [
            {**part("a", "box", ["1", "1"]), "op": "cut"},
            {**part("b", "torus", ["9", "nope"]), "repeat": 99},
        ]
    )
    errors = client.post("/cad/build", json={"program": prog}).json()["errors"]
    assert [error.split(":")[0] for error in errors] == ['part 1 "a"', 'part 1 "a"', 'part 2 "b"', 'part 2 "b"']


def test_a_cut_that_removes_everything_is_a_422_naming_the_cut():
    prog = program([part("pebble", "box", [10, 10, 10]), part("eraser", "box", [50, 50, 50], op="cut", at=(0, 0, -5))])
    response = client.post("/cad/build", json={"program": prog})
    assert response.status_code == 422
    assert response.json()["errors"] == [
        'the result is empty: part 2 "eraser" is a cut that removes everything built before it — make it smaller than what it cuts into'
    ]


def test_a_model_that_builds_but_cannot_print_is_still_a_200():
    prog = program([part("base", "box", [30, 30, 10]), part("lid", "box", [30, 30, 10], at=(50, 0, 0))])
    response = client.post("/cad/build", json={"program": prog})
    assert response.status_code == 200
    assert response.json()["report"]["printable"] is False


def test_bad_request_bodies():
    assert client.post("/cad/build", content=b"not json", headers={"content-type": "application/json"}).status_code == 422
    assert client.post("/cad/build", json=[1, 2]).status_code == 422
    assert client.post("/cad/build", json={}).status_code == 422
    values_list = client.post("/cad/build", json={"program": program([part("b", "box", [9, 9, 9])]), "values": [1]})
    assert values_list.status_code == 422 and "values must be an object" in values_list.json()["errors"][0]


def test_slider_values_can_make_a_valid_program_invalid():
    prog = program(
        [part("body", "cylinder", ["d", "d", "40"]), part("bore", "cylinder", ["d - 2*wall", "d - 2*wall", "50"], op="cut", at=(0, 0, 2))],
        [param("d", 30, 10, 60), param("wall", 2, 1, 20)],
    )
    assert client.post("/cad/build", json={"program": prog}).status_code == 200
    squeezed = client.post("/cad/build", json={"program": prog, "values": {"d": 10, "wall": 8}})
    assert squeezed.status_code == 422
    assert squeezed.json()["errors"][0] == 'part 2 "bore": size[0] (bottom diameter) must be greater than 0, got -6 from "d - 2*wall"'


# ---------- /embed without the real model ----------


class _NoModel:
    engine = None
    dim = None
    error = "offline"

    def start(self):
        pass

    def wait(self, timeout):
        return False


def test_embed_answers_503_when_the_model_is_unavailable(monkeypatch):
    monkeypatch.setattr(main, "embedder", _NoModel())
    response = client.post("/embed", json={"texts": ["a herb planter"]})
    assert response.status_code == 503
    assert response.json() == {"error": "The embedding model could not be loaded (offline)."}
    assert client.get("/health").json()["embed_engine"] is None  # and /health still answers


def test_embed_rejects_malformed_requests_and_more_than_256_texts(monkeypatch):
    monkeypatch.setattr(main, "embedder", _NoModel())
    assert client.post("/embed", json={"texts": "one string"}).status_code == 400
    assert client.post("/embed", json={"texts": ["ok", 3]}).status_code == 400
    assert client.post("/embed", json={}).status_code == 400
    too_many = client.post("/embed", json={"texts": ["x"] * 257})
    assert too_many.status_code == 400 and "at most 256" in too_many.json()["error"]


def test_a_hosted_engine_answers_only_with_the_token(monkeypatch):
    """TANK_BACKEND_TOKEN set (hosted online): /health stays open, everything else needs the header."""
    monkeypatch.setattr(main, "TOKEN", "s3cret-token")
    prog = program([part("block", "box", [10, 10, 10])])
    assert client.get("/health").status_code == 200
    assert client.get("/").status_code == 200 and "running" in client.get("/").json()["message"]
    refused = client.post("/cad/build", json={"program": prog})
    assert refused.status_code == 401 and "TANK_BACKEND_TOKEN" in refused.json()["error"]
    assert client.post("/cad/build", json={"program": prog}, headers={"x-tank-token": "wrong"}).status_code == 401
    assert client.post("/cad/build", json={"program": prog}, headers={"x-tank-token": "s3cret-token"}).status_code == 200


def test_no_token_is_asked_for_locally():
    assert main.TOKEN == "" or pytest.skip("TANK_BACKEND_TOKEN is set in this shell")
    prog = program([part("block", "box", [10, 10, 10])])
    assert client.post("/cad/build", json={"program": prog}).status_code == 200
