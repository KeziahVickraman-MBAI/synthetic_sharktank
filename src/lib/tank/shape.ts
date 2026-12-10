// Pure helpers for shape programs (Stage 5, see the comment above SHAPES in types.ts):
// cleaning a model's reply, checking a program without the CAD kernel, a safe stand-in solid,
// and the small sums the sliders need. No server imports: safe in the browser and in tests.
import type { z } from "zod";
import { SHAPES, SHAPE_SIZE, type Idea, type ShapeKind, type ShapeParam, type ShapePart, type ShapeProgram, type ShapeProgramOutput } from "./types";

export type ShapeOutput = z.infer<typeof ShapeProgramOutput>;

export const MAX_PARAMS = 8;
export const MAX_PARTS = 24;
export const MAX_REPEAT = 24;
export const MAX_EXPR_LENGTH = 200;
export const EXPR_FUNCTIONS = ["min", "max", "abs", "sqrt"] as const;
const ALLOWED = "numbers, parameter names, + - * / ( ) and min() max() abs() sqrt()";
const FUNCS = new Set<string>(EXPR_FUNCTIONS);
// Words a parameter key cannot be (they mean something else to the backend or in the .scad file).
const RESERVED = new Set([
  ...EXPR_FUNCTIONS,
  ..."and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield".split(" "),
  ..."module function let each echo use include true false undef none".split(" "),
]);
const KEY = /^[a-z][a-z0-9_]{0,39}$/;

// ---------- expressions: a tiny tokenizer, parser and evaluator (never eval) ----------

class ExprError extends Error {}

type Tok = { k: "num"; v: number } | { k: "id"; v: string } | { k: "op"; v: string };
type Node = { k: "num"; v: number } | { k: "id"; name: string } | { k: "neg"; a: Node } | { k: "bin"; op: string; a: Node; b: Node } | { k: "call"; fn: string; args: Node[] };

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    const rest = src.slice(i);
    const num = rest.match(/^(\d+\.?\d*|\.\d+)/);
    if (num) {
      out.push({ k: "num", v: Number(num[0]) });
      i += num[0].length;
      continue;
    }
    const id = rest.match(/^[A-Za-z_][A-Za-z0-9_]*/);
    if (id) {
      out.push({ k: "id", v: id[0] });
      i += id[0].length;
      continue;
    }
    if ("+-*/(),".includes(ch)) {
      out.push({ k: "op", v: ch });
      i++;
      continue;
    }
    throw new ExprError(`"${ch}" is not allowed — use only ${ALLOWED}, with no units`);
  }
  return out;
}

function parse(src: string): Node {
  if (typeof src !== "string") throw new ExprError("must be an expression string such as \"body_d / 2\"");
  if (!src.trim()) throw new ExprError("the expression is empty");
  if (src.length > MAX_EXPR_LENGTH) throw new ExprError(`the expression is too long (the limit is ${MAX_EXPR_LENGTH} characters)`);
  const toks = tokenize(src);
  let pos = 0;
  const peek = () => toks[pos];
  const isOp = (v: string) => peek()?.k === "op" && peek().v === v;
  const bad = () => new ExprError(pos >= toks.length ? "the expression stops too early" : `"${String(peek().v)}" is not expected there`);

  function atom(): Node {
    const t = peek();
    if (!t) throw bad();
    if (t.k === "num") {
      pos++;
      return { k: "num", v: t.v };
    }
    if (t.k === "id") {
      pos++;
      if (!isOp("(")) {
        if (FUNCS.has(t.v)) throw new ExprError(`${t.v} is a function: write ${t.v}(…)`);
        return { k: "id", name: t.v };
      }
      if (!FUNCS.has(t.v)) throw new ExprError(`unknown function "${t.v}" — only min(), max(), abs() and sqrt() are available`);
      pos++;
      const args: Node[] = [expr()];
      while (isOp(",")) {
        pos++;
        args.push(expr());
      }
      if (!isOp(")")) throw bad();
      pos++;
      if ((t.v === "abs" || t.v === "sqrt") && args.length !== 1) throw new ExprError(`${t.v}() needs exactly 1 value`);
      return { k: "call", fn: t.v, args };
    }
    if (t.v === "(") {
      pos++;
      const inner = expr();
      if (!isOp(")")) throw bad();
      pos++;
      return inner;
    }
    throw bad();
  }
  function unary(): Node {
    if (isOp("-")) {
      pos++;
      return { k: "neg", a: unary() };
    }
    if (isOp("+")) {
      pos++;
      return unary();
    }
    return atom();
  }
  function term(): Node {
    let a = unary();
    while (isOp("*") || isOp("/")) {
      const op = String(toks[pos++].v);
      a = { k: "bin", op, a, b: unary() };
    }
    return a;
  }
  function expr(): Node {
    let a = term();
    while (isOp("+") || isOp("-")) {
      const op = String(toks[pos++].v);
      a = { k: "bin", op, a, b: term() };
    }
    return a;
  }
  const tree = expr();
  if (pos < toks.length) throw bad();
  return tree;
}

function names(n: Node, out: string[] = []): string[] {
  if (n.k === "id") {
    if (!out.includes(n.name)) out.push(n.name);
  } else if (n.k === "neg") names(n.a, out);
  else if (n.k === "bin") {
    names(n.a, out);
    names(n.b, out);
  } else if (n.k === "call") n.args.forEach((a) => names(a, out));
  return out;
}

function evaluate(n: Node, env: Record<string, number>): number {
  switch (n.k) {
    case "num":
      return n.v;
    case "id":
      if (!(n.name in env)) throw new ExprError(`unknown name "${n.name}"`);
      return env[n.name];
    case "neg":
      return -evaluate(n.a, env);
    case "bin": {
      const a = evaluate(n.a, env);
      const b = evaluate(n.b, env);
      if (n.op === "+") return a + b;
      if (n.op === "-") return a - b;
      if (n.op === "*") return a * b;
      if (b === 0) throw new ExprError("division by zero");
      return a / b;
    }
    case "call": {
      const args = n.args.map((a) => evaluate(a, env));
      if (n.fn === "sqrt") {
        if (args[0] < 0) throw new ExprError(`square root of a negative number (${fmt(args[0])})`);
        return Math.sqrt(args[0]);
      }
      if (n.fn === "abs") return Math.abs(args[0]);
      return n.fn === "min" ? Math.min(...args) : Math.max(...args);
    }
  }
}

/** A number as short text: 60, 2.4, -0.125. */
export function fmt(n: number): string {
  if (!Number.isFinite(n)) return "0";
  return String(Math.round(n * 1e4) / 1e4);
}

/** The parameter names an expression uses. Throws an Error with a plain message if it cannot be read. */
export function exprNames(src: string): string[] {
  return names(parse(src));
}

/** Work out an expression with the given parameter values. Throws an Error with a plain message. */
export function evalExpr(src: string, env: Record<string, number>): number {
  const v = evaluate(parse(src), env);
  if (!Number.isFinite(v)) throw new ExprError("does not give a finite number");
  return v;
}

// ---------- values ----------

export function defaultValues(program: ShapeProgram): Record<string, number> {
  return Object.fromEntries(program.params.map((p) => [p.key, p.value]));
}

/** Slider values made safe: one per parameter, clamped to its range; unknown keys and non-numbers are dropped. */
export function clampValues(program: ShapeProgram, values?: Record<string, unknown> | null): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of program.params) {
    const given = values?.[p.key];
    const v = typeof given === "number" && Number.isFinite(given) ? given : p.value;
    out[p.key] = Math.round(Math.min(p.max, Math.max(p.min, v)) * 1e4) / 1e4;
  }
  return out;
}

export const stepFor = (min: number, max: number) => (max - min >= 20 ? 1 : max - min >= 5 ? 0.5 : 0.1);

// ---------- checking a program without the kernel ----------

const partLabel = (i: number, name: unknown) => (typeof name === "string" && name.trim() ? `part ${i} "${name.trim().slice(0, 48)}"` : `part ${i}`);
const A_SHAPE: Record<ShapeKind, string> = { box: "a box", cylinder: "a cylinder", sphere: "a sphere", torus: "a torus" };

/** Every expression of a part with the words that say where it is. */
function partFields(part: ShapePart): { where: string; src: string; size: number | null }[] {
  const out: { where: string; src: string; size: number | null }[] = [];
  (Array.isArray(part.size) ? part.size : []).forEach((src, i) => out.push({ where: `size[${i}]`, src, size: i }));
  if (part.shape === "box") out.push({ where: "round", src: part.round, size: null });
  (Array.isArray(part.at) ? part.at : []).forEach((src, i) => out.push({ where: `at[${i}] (${"xyz"[i] ?? "?"})`, src, size: null }));
  (Array.isArray(part.rot) ? part.rot : []).forEach((src, i) => out.push({ where: `rot[${i}] (${"xyz"[i] ?? "?"})`, src, size: null }));
  return out;
}

/** The first size that is zero, negative or cannot be worked out with these values; null when every part is fine. */
function sizeProblem(program: ShapeProgram, env: Record<string, number>): string | null {
  for (let i = 0; i < program.parts.length; i++) {
    const part = program.parts[i];
    for (const f of partFields(part)) {
      let v: number;
      try {
        v = evalExpr(f.src, env);
      } catch (e) {
        return `${partLabel(i + 1, part.name)}: ${f.where}: ${(e as Error).message} in "${f.src}"`;
      }
      if (f.size === null) continue;
      const cone = part.shape === "cylinder" && f.size === 1;
      if (v < 0 || (v === 0 && !cone)) return `${partLabel(i + 1, part.name)}: ${f.where} must be ${cone ? "0 or more" : "greater than 0"}, got ${fmt(v)} from "${f.src}"`;
    }
  }
  return null;
}

/**
 * Problems that can be found without building the shape, in plain English and naming the part.
 * An empty list means the program is well formed (the kernel may still find geometry problems).
 */
export function validateProgram(p: ShapeProgram): string[] {
  const errors: string[] = [];
  if (!p || typeof p !== "object" || !Array.isArray(p.params) || !Array.isArray(p.parts)) return ["the program must have a params list and a parts list"];
  if (p.params.length > MAX_PARAMS) errors.push(`the program has ${p.params.length} parameters; the limit is ${MAX_PARAMS}`);
  if (p.parts.length > MAX_PARTS) errors.push(`the program has ${p.parts.length} parts; the limit is ${MAX_PARTS}`);
  if (p.parts.length === 0) errors.push('the program has no parts — add at least one "add" part');

  const keys = new Set<string>();
  let paramsOk = true;
  p.params.forEach((q, i) => {
    const before = errors.length;
    const where = typeof q?.key === "string" && q.key ? `parameter "${q.key}"` : `parameter ${i + 1}`;
    if (!q || typeof q.key !== "string" || !KEY.test(q.key)) errors.push(`${where}: key must be a short snake_case name such as body_d`);
    else if (RESERVED.has(q.key)) errors.push(`${where}: "${q.key}" is a reserved word and cannot be a key — try ${q.key}_mm`);
    else if (keys.has(q.key)) errors.push(`${where}: this key is used twice — every parameter needs its own key`);
    else keys.add(q.key);
    if (q) {
      for (const f of ["value", "min", "max"] as const) if (typeof q[f] !== "number" || !Number.isFinite(q[f])) errors.push(`${where}: ${f} must be a number`);
      if (errors.length === before) {
        if (!(q.min < q.max)) errors.push(`${where}: min (${fmt(q.min)}) must be less than max (${fmt(q.max)})`);
        else if (q.value < q.min || q.value > q.max) errors.push(`${where}: value ${fmt(q.value)} is outside its range ${fmt(q.min)} to ${fmt(q.max)}`);
      }
    }
    if (errors.length > before) paramsOk = false;
  });

  let partsOk = true;
  const known = [...keys].join(", ") || "none: use plain numbers";
  p.parts.forEach((part, i) => {
    const before = errors.length;
    const where = partLabel(i + 1, part?.name);
    if (!part || typeof part !== "object") {
      errors.push(`${where}: must be an object with name, op, shape, size, at and rot`);
      partsOk = false;
      return;
    }
    if (part.op !== "add" && part.op !== "cut") errors.push(`${where}: op must be "add" or "cut"`);
    else if (i === 0 && part.op !== "add") errors.push(`${where}: the first part must be "add" — there is nothing to cut from yet`);
    if (!(SHAPES as readonly string[]).includes(part.shape)) errors.push(`${where}: unknown shape "${String(part.shape)}" — use box, cylinder, sphere or torus (for a cone, use a cylinder with a top diameter of 0)`);
    else {
      const need = SHAPE_SIZE[part.shape];
      if (!Array.isArray(part.size) || part.size.length !== need.count)
        errors.push(`${where}: size needs ${need.count === 1 ? "1 entry" : `${need.count} entries`} for ${A_SHAPE[part.shape]}, got ${Array.isArray(part.size) ? part.size.length : 0} — use ${need.meaning}`);
      if (part.shape === "cylinder" && !(part.sides === 0 || (Number.isInteger(part.sides) && part.sides >= 3 && part.sides <= 12)))
        errors.push(`${where}: sides must be 0 for a round cylinder, or a whole number from 3 to 12 for a prism`);
    }
    for (const f of ["at", "rot"] as const) if (!Array.isArray(part[f]) || part[f].length !== 3) errors.push(`${where}: ${f} needs 3 entries [x, y, z]`);
    if (!Number.isInteger(part.repeat) || part.repeat < 1 || part.repeat > MAX_REPEAT) errors.push(`${where}: repeat must be a whole number from 1 to ${MAX_REPEAT}`);
    for (const f of partFields(part)) {
      try {
        const unknown = exprNames(f.src).filter((n) => !keys.has(n));
        if (unknown.length) errors.push(`${where}: ${f.where}: unknown name "${unknown[0]}" in "${f.src}" — known names: ${known}`);
      } catch (e) {
        errors.push(`${where}: ${f.where}: ${(e as Error).message}${typeof f.src === "string" ? ` in "${f.src.slice(0, 80)}"` : ""}`);
      }
    }
    if (errors.length > before) partsOk = false;
  });

  // With well-formed parameters and parts, work the sizes out: at the defaults, then with each slider at its ends.
  if (paramsOk && partsOk && p.parts.length <= MAX_PARTS) {
    const env = defaultValues(p);
    const atDefault = sizeProblem(p, env);
    if (atDefault) errors.push(atDefault);
    else
      for (const q of p.params)
        for (const end of ["min", "max"] as const) {
          const problem = sizeProblem(p, { ...env, [q.key]: q[end] });
          if (problem) errors.push(`${problem} when "${q.label}" is at its ${end} (${fmt(q[end])}) — narrow that slider's range`);
        }
  }
  return errors.slice(0, 12);
}

// ---------- cleaning a model's reply ----------

function snake(raw: unknown, fallback: string): string {
  let k = String(raw ?? "")
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!k) k = fallback;
  if (/^[0-9]/.test(k)) k = `p_${k}`;
  k = k.slice(0, 32);
  if (RESERVED.has(k)) k = `${k}_mm`;
  return k;
}

const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : fallback);
const r4 = (n: number) => Math.round(n * 1e4) / 1e4;

/**
 * Narrow each slider so that, moved on its own to either end, every size in the program is still
 * a positive number. (Geometry problems such as parts drifting apart need the kernel to find.)
 */
function tightenRanges(program: ShapeProgram): void {
  const env = defaultValues(program);
  if (sizeProblem(program, env)) return; // broken at the defaults: validateProgram will say why
  for (const p of program.params) {
    for (const end of ["min", "max"] as const) {
      let v = p[end];
      for (let k = 0; k < 8 && sizeProblem(program, { ...env, [p.key]: v }); k++) v = (v + p.value) / 2;
      if (sizeProblem(program, { ...env, [p.key]: v })) v = p.value;
      p[end] = r4(v);
    }
    if (!(p.min < p.max)) {
      // Nothing can move: leave a hair of travel so the slider is still valid.
      p.min = r4(Math.min(p.min, p.value - p.step));
      p.max = r4(Math.max(p.max, p.value + p.step));
    }
  }
}

/**
 * Turn a model's reply into a clean ShapeProgram: snake_case unique keys (expressions follow the
 * renames), values inside their ranges, a step, three-entry `at` and `rot`, whole-number repeats,
 * and no more than 8 parameters (extra ones become plain numbers) and 24 parts.
 */
export function toProgram(output: ShapeOutput): ShapeProgram {
  const rawParams = Array.isArray(output?.params) ? output.params : [];
  const rename = new Map<string, string>(); // what the model wrote -> the key, or a plain number for a dropped parameter
  const used = new Set<string>();
  const params: ShapeParam[] = [];
  rawParams.forEach((raw, i) => {
    const written = String(raw?.key ?? "").trim();
    let value = num(raw?.value, 10);
    if (params.length >= MAX_PARAMS) {
      rename.set(written, value < 0 ? `(${fmt(value)})` : fmt(value));
      return;
    }
    let key = snake(written, `p${i + 1}`);
    for (let n = 2; used.has(key); n++) key = `${snake(written, `p${i + 1}`).slice(0, 28)}_${n}`;
    used.add(key);
    rename.set(written, key);
    let min = num(raw?.min, value * 0.5);
    let max = num(raw?.max, value * 1.5);
    if (min > max) [min, max] = [max, min];
    if (min === max) {
      const pad = Math.max(1, Math.abs(value) * 0.25);
      min -= pad;
      max += pad;
    }
    value = Math.min(max, Math.max(min, value));
    const label = String(raw?.label ?? "").trim().slice(0, 60) || key.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
    params.push({ key, label, value: r4(value), min: r4(min), max: r4(max), step: stepFor(min, max) });
  });

  const clean = (raw: unknown): string => {
    let s = typeof raw === "number" ? fmt(raw) : String(raw ?? "").trim();
    if (!s) return "0";
    s = s
      .replace(/[−–—]/g, "-")
      .replace(/[×·]/g, "*")
      .replace(/÷/g, "/")
      .replace(/(\d)\s*(mm|deg|degrees|°)(?![A-Za-z0-9_])/gi, "$1");
    // Every name (a word not glued to a number, such as the e in 1e3) follows the key renames.
    return s.replace(/(^|[^\w.])([A-Za-z_]\w*)/g, (_all, pre: string, id: string) => {
      if (FUNCS.has(id.toLowerCase())) return pre + id.toLowerCase();
      const mapped = rename.get(id);
      if (mapped !== undefined) return pre + mapped;
      const asKey = snake(id, id);
      return pre + (used.has(asKey) ? asKey : id);
    });
  };
  const triple = (raw: unknown): [string, string, string] => {
    const a = Array.isArray(raw) ? raw : [];
    return [clean(a[0]), clean(a[1]), clean(a[2])];
  };

  const parts: ShapePart[] = (Array.isArray(output?.parts) ? output.parts : []).slice(0, MAX_PARTS).map((raw, i) => {
    const shape = raw?.shape as ShapeKind;
    let size = (Array.isArray(raw?.size) ? raw.size : []).map(clean);
    if (shape === "cylinder" && size.length === 2) size = [size[0], size[0], size[1]]; // [diameter, height]
    if (shape === "sphere" && size.length > 1 && size.every((s) => s === size[0])) size = [size[0]];
    const sides = Math.round(num(raw?.sides, 0));
    const repeat = Math.round(num(raw?.repeat, 1));
    return {
      name: String(raw?.name ?? "").trim().slice(0, 48) || `part ${i + 1}`,
      op: raw?.op,
      shape,
      size,
      round: shape === "box" ? clean(raw?.round) : "0",
      sides: shape === "cylinder" && sides >= 3 && sides <= 12 ? sides : 0,
      at: triple(raw?.at),
      rot: triple(raw?.rot),
      repeat: Math.min(MAX_REPEAT, Math.max(1, repeat)),
    };
  });

  const program: ShapeProgram = { params, parts, notes: String(output?.notes ?? "").replace(/\s+/g, " ").trim().slice(0, 300) };
  try {
    tightenRanges(program);
  } catch {
    // an expression that cannot be read: validateProgram reports it
  }
  return program;
}

/** The program in the shape a model returns it (no step), for the scripted demo answer and for prompts. */
export function programToOutput(p: ShapeProgram): ShapeOutput {
  return {
    params: p.params.map(({ key, label, value, min, max }) => ({ key, label, value, min, max })),
    parts: p.parts.map((q) => ({ name: q.name, op: q.op, shape: q.shape, size: [...q.size], round: q.round, sides: q.sides, at: [...q.at], rot: [...q.rot], repeat: q.repeat })),
    notes: p.notes,
  };
}

// ---------- the stand-in solid ----------

const slider = (key: string, label: string, value: number, lo: number, hi: number): ShapeParam => {
  const v = Math.round(value);
  const min = Math.max(lo, Math.round(v * 0.6));
  const max = Math.max(min + 2, Math.min(hi, Math.round(v * 1.4)));
  return { key, label, value: Math.min(max, Math.max(min, v)), min, max, step: 1 };
};
const upright = (name: string, op: "add" | "cut", shape: ShapeKind, size: string[], z: string, round = "0"): ShapePart => ({ name, op, shape, size, round, sides: 0, at: ["0", "0", z], rot: ["0", "0", "0"], repeat: 1 });

/** The idea's rough size, shrunk in proportion if needed so the longest side fits a 200 mm print. */
export function printSize(idea: Pick<Idea, "dimensions">, limit = 190): { l: number; w: number; h: number; scale: number } {
  const d = idea.dimensions;
  const raw = [d?.length_mm, d?.width_mm, d?.height_mm].map((n) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? n : 80));
  const scale = Math.min(1, limit / Math.max(...raw));
  const [l, w, h] = raw.map((n) => Math.max(12, Math.round(n * scale)));
  return { l, w, h, scale };
}

/**
 * A simple solid that always builds and prints: an open cup when the idea is about as wide as it
 * is long, otherwise an open rounded box, sized from the idea's rough dimensions. Used when a
 * model's own program cannot be repaired.
 */
export function fallbackProgram(idea: Pick<Idea, "name" | "dimensions">): ShapeProgram {
  const { l, w, h, scale } = printSize(idea);
  const height = Math.max(20, h);
  const scaled = scale < 1 ? ` Shown at ${Math.round(scale * 100)}% of full size so it fits the printer.` : "";
  const wall: ShapeParam = { key: "wall", label: "Wall thickness", value: 2.4, min: 1.6, max: 5, step: 0.1 };
  if (Math.abs(l - w) <= 0.2 * Math.max(l, w)) {
    const d = Math.max(30, Math.round((l + w) / 2));
    return {
      params: [slider("body_d", "Diameter", d, 30, 200), slider("body_h", "Height", height, 20, 200), wall],
      parts: [
        upright("body", "add", "cylinder", ["body_d * 0.85", "body_d", "body_h"], "0"),
        upright("hollow", "cut", "cylinder", ["body_d * 0.85 - 2 * wall", "body_d - 2 * wall", "body_h"], "wall + 1"),
      ],
      notes: `A simplified stand-in for ${idea.name}: an open cup. Print upright, no supports.${scaled}`,
    };
  }
  return {
    params: [slider("length", "Length", Math.max(30, l), 30, 200), slider("width", "Width", Math.max(30, w), 30, 200), slider("height", "Height", height, 20, 200), wall],
    parts: [
      upright("body", "add", "box", ["length", "width", "height"], "0", "min(length, width) * 0.15"),
      upright("hollow", "cut", "box", ["length - 2 * wall", "width - 2 * wall", "height"], "wall + 1", "max(min(length, width) * 0.15 - wall, 0)"),
    ],
    notes: `A simplified stand-in for ${idea.name}: an open rounded box. Print upright, no supports.${scaled}`,
  };
}

// ---------- scripted improvements (used by "refine" in demo sessions) ----------

/**
 * A small, predictable improvement from the printability warnings and the user's note:
 * thicken walls under 1.6 mm, widen a base that may tip, and follow plain words in the note
 * (taller, shorter, wider, narrower, thicker, thinner, bigger, smaller). Returns the new values
 * and what changed in words; `changes` is empty when there was nothing to do.
 */
export function improveValues(program: ShapeProgram, values: Record<string, number>, warnings: string[], note = ""): { program: ShapeProgram; values: Record<string, number>; changes: string[] } {
  const next: ShapeProgram = { ...program, params: program.params.map((p) => ({ ...p })) };
  const out = clampValues(next, values);
  const changes: string[] = [];
  const set = (p: ShapeParam, to: number, why: string) => {
    const target = Math.round(to / p.step) * p.step;
    if (target > p.max) p.max = r4(Math.min(target, p.value * 2 + 10));
    if (target < p.min) p.min = r4(Math.max(target, 0.4));
    const v = r4(Math.min(p.max, Math.max(p.min, target)));
    if (v === out[p.key]) return;
    changes.push(`${p.label}: ${fmt(out[p.key])} to ${fmt(v)} mm (${why})`);
    out[p.key] = v;
  };
  const is = (p: ShapeParam, re: RegExp) => re.test(`${p.key} ${p.label}`.toLowerCase());
  const WALL = /wall|thick/;
  const HEIGHT = /height|tall|_h\b|depth/;
  const WIDTH = /diam|width|wide|_d\b|_w\b|length|_l\b/;
  const BASE = /base|bottom|foot|feet|flat|stand|brim/;
  const text = note.toLowerCase();
  const tips = warnings.some((w) => /tip over/i.test(w));
  for (const p of next.params) {
    const v = out[p.key];
    if (is(p, WALL)) {
      if (v < 1.6) set(p, 1.6, "walls under 1.6 mm may not print");
      else if (/thicker|stronger|sturd/.test(text)) set(p, v * 1.25, "your note");
      else if (/thinner|lighter/.test(text)) set(p, Math.max(1.6, v * 0.8), "your note");
      continue;
    }
    if (tips && is(p, BASE)) set(p, v * 1.2, "a wider base, so it does not tip over");
    else if (is(p, HEIGHT) && /taller|higher/.test(text)) set(p, v * 1.15, "your note");
    else if (is(p, HEIGHT) && /shorter|lower/.test(text)) set(p, v * 0.85, "your note");
    else if (is(p, WIDTH) && /wider|broader/.test(text)) set(p, v * 1.15, "your note");
    else if (is(p, WIDTH) && /narrower|slimmer/.test(text)) set(p, v * 0.85, "your note");
    else if (/bigger|larger/.test(text)) set(p, v * 1.1, "your note");
    else if (/smaller|compact/.test(text)) set(p, v * 0.9, "your note");
  }
  return { program: next, values: out, changes };
}
