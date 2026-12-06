"""Safe arithmetic for shape programs.

Every number in a shape program is an expression string such as ``"body_d / 2 - wall"``.
The text comes from a language model, so it is never handed to ``eval``. It is parsed with
Python's own parser (``ast``) and then checked node by node against a short whitelist:

* numbers, and names (which must be parameter keys of the program)
* ``+ - * /``, brackets and unary minus
* ``min() max() abs() sqrt()``

Anything else (attribute access, other function calls, strings, comparisons, ``**`` ...) is
rejected before a single thing is evaluated. The same checked tree is used to work out the
value and to write the expression back out for OpenSCAD, so both always agree.
"""

from __future__ import annotations

import ast
import math
import warnings
from collections.abc import Mapping
from dataclasses import dataclass

MAX_LENGTH = 200  # characters; keeps parsing and evaluation trivially cheap
ALLOWED = "numbers, parameter names, + - * / ( ) and min() max() abs() sqrt()"

# name -> (fewest arguments, most arguments or None for "any number")
FUNCTIONS: dict[str, tuple[int, int | None]] = {
    "min": (1, None),
    "max": (1, None),
    "abs": (1, 1),
    "sqrt": (1, 1),
}

_BINARY = {ast.Add: "+", ast.Sub: "-", ast.Mult: "*", ast.Div: "/"}
_PRECEDENCE = {ast.Add: 1, ast.Sub: 1, ast.Mult: 2, ast.Div: 2}
_NOT_SUPPORTED = {
    ast.Pow: "**",
    ast.Mod: "%",
    ast.FloorDiv: "//",
    ast.BitXor: "^",
    ast.BitOr: "|",
    ast.BitAnd: "&",
    ast.LShift: "<<",
    ast.RShift: ">>",
    ast.MatMult: "@",
}


class ExprError(ValueError):
    """Something is wrong with one expression. The message is plain English and quotes the
    expression; the caller adds which part and field it belongs to."""


class _MathError(Exception):
    """Raised while evaluating; Expr.value turns it into an ExprError that quotes the expression."""


class UnknownName(ExprError):
    """The expression uses a name that is not a parameter key."""

    def __init__(self, name: str, source: str):
        self.name = name
        super().__init__(f'unknown name "{name}" in expression "{quote(source)}"')


def quote(text: object, limit: int = 80) -> str:
    """Text made safe to show inside a one-line message: no control characters, no quotes, not too long."""
    clean = "".join(ch if ch.isprintable() else " " for ch in str(text)).replace('"', "'")
    clean = " ".join(clean.split())
    return clean if len(clean) <= limit else clean[: limit - 1] + "…"


def format_number(value: float) -> str:
    """A number as short, plain text: 60, 2.4, -0.125 (never 60.0 or 2.4000000001)."""
    if not math.isfinite(value):
        return "0"
    if abs(value) >= 1e15:
        return repr(float(value))  # e.g. 1e+20: still valid in OpenSCAD
    if value == int(value):
        return str(int(value))
    text = f"{value:.6f}".rstrip("0").rstrip(".")
    if text in ("", "-", "-0", "0"):  # too small for six decimals: fall back to the exact form
        text = repr(float(value))
    return text


@dataclass(frozen=True)
class Expr:
    """One checked expression."""

    source: str  # as written in the program
    tree: ast.expr  # the syntax tree, already checked against the whitelist

    def names(self) -> list[str]:
        """The parameter names the expression uses, in order of first use."""
        found: list[str] = []
        _collect_names(self.tree, found)
        return found

    def value(self, env: Mapping[str, float]) -> float:
        """Work out the value. Raises ExprError for unknown names, division by zero,
        a square root of a negative number, or a result that is not a finite number."""
        for name in self.names():
            if name not in env:
                raise UnknownName(name, self.source)
        try:
            result = _evaluate(self.tree, env)
        except ZeroDivisionError:
            raise ExprError(f'division by zero in expression "{quote(self.source)}"') from None
        except _MathError as err:
            raise ExprError(f'{err} in expression "{quote(self.source)}"') from None
        except OverflowError:
            raise ExprError(f'expression "{quote(self.source)}" is too large to work out') from None
        if not math.isfinite(result):
            raise ExprError(f'expression "{quote(self.source)}" does not give a finite number')
        return result

    def scad(self) -> str:
        """The same expression as OpenSCAD source, tidily spaced."""
        return _render(self.tree)[0]


def compile_expr(raw: object) -> Expr:
    """Parse and check one expression. Accepts a string, or a plain number as a convenience.
    Raises ExprError when it is not a simple arithmetic expression."""
    if isinstance(raw, bool) or not isinstance(raw, (str, int, float)):
        raise ExprError(f"expected an expression string such as \"body_d / 2\", got {quote(repr(raw), 40)}")
    if isinstance(raw, (int, float)):
        if not math.isfinite(raw):
            raise ExprError("expected a finite number")
        return Expr(format_number(raw), ast.Constant(float(raw)))

    text = raw.strip()
    if not text:
        raise ExprError("the expression is empty")
    if len(text) > MAX_LENGTH:
        raise ExprError(f"the expression is too long ({len(text)} characters; the limit is {MAX_LENGTH})")
    try:
        with warnings.catch_warnings():  # the parser warns about oddities such as "5(3)"; we reject those ourselves
            warnings.simplefilter("ignore")
            tree = ast.parse(text, mode="eval").body
    except (SyntaxError, ValueError, RecursionError, MemoryError):
        raise ExprError(f'cannot read expression "{quote(text)}" — use only {ALLOWED}, with no units') from None
    _check(tree, text)
    return Expr(text, tree)


# ---------- the whitelist ----------


def _check(node: ast.AST, source: str) -> None:
    if isinstance(node, ast.Constant):
        if isinstance(node.value, bool) or not isinstance(node.value, (int, float)):
            raise ExprError(f'only plain numbers are allowed in expression "{quote(source)}"')
        try:
            float(node.value)
        except OverflowError:
            raise ExprError(f'a number in expression "{quote(source)}" is too large') from None
        return
    if isinstance(node, ast.Name):
        return
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.USub, ast.UAdd)):
        _check(node.operand, source)
        return
    if isinstance(node, ast.BinOp):
        if type(node.op) not in _BINARY:
            symbol = _NOT_SUPPORTED.get(type(node.op), "that operator")
            hint = " (write x * x for a square)" if symbol in ("**", "^") else ""
            raise ExprError(f'"{symbol}" is not supported in expression "{quote(source)}"{hint} — use only {ALLOWED}')
        _check(node.left, source)
        _check(node.right, source)
        return
    if isinstance(node, ast.Call):
        if not isinstance(node.func, ast.Name):
            raise ExprError(f'only min(), max(), abs() and sqrt() can be called in expression "{quote(source)}"')
        if node.func.id not in FUNCTIONS:
            raise ExprError(
                f'unknown function "{quote(node.func.id, 30)}" in expression "{quote(source)}" — only min(), max(), abs() and sqrt() are available'
            )
        fewest, most = FUNCTIONS[node.func.id]
        if node.keywords:
            raise ExprError(f'{node.func.id}() takes plain values only in expression "{quote(source)}"')
        if len(node.args) < fewest or (most is not None and len(node.args) > most):
            wanted = "at least 1 value" if most is None else "exactly 1 value"
            raise ExprError(f'{node.func.id}() needs {wanted} in expression "{quote(source)}"')
        for arg in node.args:
            _check(arg, source)
        return
    raise ExprError(f'cannot use that in expression "{quote(source)}" — use only {ALLOWED}')


def _collect_names(node: ast.AST, found: list[str]) -> None:
    if isinstance(node, ast.Name):
        if node.id not in found:
            found.append(node.id)
    elif isinstance(node, ast.UnaryOp):
        _collect_names(node.operand, found)
    elif isinstance(node, ast.BinOp):
        _collect_names(node.left, found)
        _collect_names(node.right, found)
    elif isinstance(node, ast.Call):  # the function name itself is not a parameter name
        for arg in node.args:
            _collect_names(arg, found)


# ---------- evaluation (only ever sees a checked tree) ----------


def _evaluate(node: ast.AST, env: Mapping[str, float]) -> float:
    if isinstance(node, ast.Constant):
        return float(node.value)  # type: ignore[arg-type]
    if isinstance(node, ast.Name):
        return float(env[node.id])
    if isinstance(node, ast.UnaryOp):
        operand = _evaluate(node.operand, env)
        return -operand if isinstance(node.op, ast.USub) else operand
    if isinstance(node, ast.BinOp):
        left, right = _evaluate(node.left, env), _evaluate(node.right, env)
        if isinstance(node.op, ast.Add):
            return left + right
        if isinstance(node.op, ast.Sub):
            return left - right
        if isinstance(node.op, ast.Mult):
            return left * right
        return left / right  # raises ZeroDivisionError, reported by Expr.value
    if isinstance(node, ast.Call):
        name = node.func.id  # type: ignore[attr-defined]
        args = [_evaluate(arg, env) for arg in node.args]
        if name == "sqrt":
            if args[0] < 0:
                raise _MathError(f"square root of a negative number ({format_number(args[0])})")
            return math.sqrt(args[0])
        if name == "abs":
            return abs(args[0])
        return min(args) if name == "min" else max(args)
    raise _MathError("something that cannot be worked out")  # unreachable after _check


# ---------- writing the expression back out (valid OpenSCAD and valid Python) ----------


def _render(node: ast.AST) -> tuple[str, int]:
    """Returns (text, precedence). Precedence: 1 for + -, 2 for * /, 3 for unary minus, 4 for atoms."""
    if isinstance(node, ast.Constant):
        value = float(node.value)  # type: ignore[arg-type]
        return (format_number(value), 4) if value >= 0 else (format_number(value), 3)
    if isinstance(node, ast.Name):
        return node.id, 4
    if isinstance(node, ast.UnaryOp):
        text, prec = _render(node.operand)
        if isinstance(node.op, ast.UAdd):
            return text, prec
        return ("-" + (text if prec >= 4 else f"({text})")), 3
    if isinstance(node, ast.BinOp):
        prec = _PRECEDENCE[type(node.op)]
        left, left_prec = _render(node.left)
        right, right_prec = _render(node.right)
        if left_prec < prec:
            left = f"({left})"
        if right_prec <= prec or right_prec == 3:  # keeps "a - (b - c)" and "a * (-b)" unambiguous
            right = f"({right})"
        return f"{left} {_BINARY[type(node.op)]} {right}", prec
    if isinstance(node, ast.Call):
        args = ", ".join(_render(arg)[0] for arg in node.args)
        return f"{node.func.id}({args})", 4  # type: ignore[attr-defined]
    raise ExprError("cannot write out that expression")  # unreachable after _check
