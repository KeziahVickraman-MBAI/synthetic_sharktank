// The small vocabulary every hand-written shape program is built from (see shapes.ts and products.ts).
// Pure data and functions: safe in the browser, on the server and in tests.
import type { ShapeKind, ShapeParam, ShapePart } from "../types";

export type E = string | number;
export interface Place {
  at?: [E, E, E];
  rot?: [E, E, E];
  round?: E;
  sides?: number;
  repeat?: number;
}
const three = (v: [E, E, E] | undefined): [string, string, string] => [String(v?.[0] ?? 0), String(v?.[1] ?? 0), String(v?.[2] ?? 0)];
const make =
  (op: "add" | "cut") =>
  (name: string, shape: ShapeKind, size: E[], o: Place = {}): ShapePart => ({ name, op, shape, size: size.map(String), round: String(o.round ?? 0), sides: o.sides ?? 0, at: three(o.at), rot: three(o.rot), repeat: o.repeat ?? 1 });
export const add = make("add");
export const cut = make("cut");
export const P = (key: string, label: string, value: number, min: number, max: number, step = 1): ShapeParam => ({ key, label, value, min, max, step });

/**
 * A shallow opening cut down from a face at height `top`, `depth` deep (the light, the screen, the
 * grille). The cutter pokes 1 mm above the face so it never ends exactly on it.
 */
export const pocket = (name: string, shape: "box" | "cylinder", size: [E, E], o: { top: E; depth?: E; at?: [E, E]; round?: E; repeat?: number }): ShapePart => {
  const depth = o.depth ?? 1.4;
  const [x, y] = o.at ?? [0, 0];
  return cut(name, shape, [size[0], size[1], `${depth} + 1`], { at: [x, y, `${o.top} - ${depth}`], round: o.round, repeat: o.repeat });
};
