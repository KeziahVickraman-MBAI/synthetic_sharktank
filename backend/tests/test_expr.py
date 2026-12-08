"""Expressions: the arithmetic a shape program may use, and everything it may not."""

import pytest

from app.expr import ExprError, UnknownName, compile_expr

ENV = {"body_d": 60.0, "wall": 2.4, "h": 80.0}


@pytest.mark.parametrize(
    "source, expected",
    [
        ("42", 42.0),
        ("body_d / 2 - wall", 27.6),
        ("body_d - 2*wall", 55.2),
        ("-(body_d + wall) * 2", -124.8),
        ("min(body_d, h) / max(1, wall)", 25.0),
        ("sqrt(abs(-16))", 4.0),
        ("h - -wall", 82.4),
        ("2 * (3 + 4) * 5", 70.0),
        ("1e2 + .5", 100.5),
        ("  h  ", 80.0),
    ],
)
def test_valid_expressions(source, expected):
    assert compile_expr(source).value(ENV) == pytest.approx(expected)


def test_plain_numbers_are_accepted_as_expressions():
    assert compile_expr(12).value({}) == 12.0
    assert compile_expr(2.5).value({}) == 2.5


def test_unknown_name_is_reported_with_the_expression():
    with pytest.raises(UnknownName) as caught:
        compile_expr("body_d - 2*wal").value(ENV)
    assert caught.value.name == "wal"
    assert str(caught.value) == 'unknown name "wal" in expression "body_d - 2*wal"'


@pytest.mark.parametrize(
    "source",
    [
        "__import__('os').system('echo hacked')",
        "__import__('os')",
        "open('/etc/passwd').read()",
        "eval('1+1')",
        "exec('x = 1')",
        "(1).__class__.__bases__",
        "h.__class__",
        "[c for c in ().__class__.__base__.__subclasses__()]",
        "lambda: 1",
        "h if h else 1",
        "'a' * 10",
        "f'{h}'",
        "h ** 9",
        "h ^ 2",
        "h % 7",
        "h // 7",
        "h < 1",
        "h; h",
        "h\nimport os",
        "sin(h)",
        "max(h, key=h)",
        "abs(1, 2)",
        "True",
        "None",
        "1j",
        "60mm",
        "",
        "h" + " + 1" * 80,  # too long
        "(" * 150 + "1" + ")" * 150,  # too deep
    ],
)
def test_anything_but_simple_arithmetic_is_rejected(source):
    with pytest.raises(ExprError):
        compile_expr(source).value(ENV)


def test_rejection_happens_before_anything_runs(tmp_path):
    marker = tmp_path / "ran"
    with pytest.raises(ExprError):
        compile_expr(f"__import__('pathlib').Path({str(marker)!r}).write_text('x')")
    assert not marker.exists()


@pytest.mark.parametrize(
    "source, fragment",
    [
        ("1 / 0", "division by zero"),
        ("h / (wall - wall)", "division by zero"),
        ("sqrt(wall - 10)", "square root of a negative number"),
        ("1e308 * 10", "finite"),
    ],
)
def test_arithmetic_that_cannot_be_worked_out(source, fragment):
    with pytest.raises(ExprError, match=fragment):
        compile_expr(source).value(ENV)


def test_non_strings_are_rejected():
    for bad in (None, True, ["1"], {"a": 1}, float("nan"), float("inf")):
        with pytest.raises(ExprError):
            compile_expr(bad)


@pytest.mark.parametrize(
    "source, scad",
    [
        ("body_d-2*wall", "body_d - 2 * wall"),
        ("h-(wall-1)", "h - (wall - 1)"),
        ("h/(wall*2)", "h / (wall * 2)"),
        ("-(h+1)", "-(h + 1)"),
        ("h - -wall", "h - (-wall)"),
        ("+h", "h"),
        ("min(h,wall)+1.50", "min(h, wall) + 1.5"),
        ("1_000 + 0x10", "1000 + 16"),
    ],
)
def test_expressions_are_written_out_as_valid_openscad(source, scad):
    expr = compile_expr(source)
    assert expr.scad() == scad
    # the written-out form means the same thing
    assert compile_expr(expr.scad()).value(ENV) == pytest.approx(expr.value(ENV))
