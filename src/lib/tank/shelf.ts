// Novelty against real products (the product shelf, config/tank/shelf.ts).
// Pure: no I/O, so the same code runs on the server, in the browser and in the tests.
//
// Today's novelty index measures distance from what other AIs suggest. This measures distance
// from what is already on sale. Every idea and every shelf product is first rewritten into the
// same six fields (where it lives, form, input, output, AI job, revenue), and each field is
// embedded and compared on its own, so the measure follows function rather than wording.
//
//   field distance  d_f(a, b)   cosine distance between field f of a and field f of b
//   distance        D(a, b)     mean of the six field distances
//   nearest                     the shelf product with the smallest D (any industry, exited ones included)
//   reference       R           median, over shelf products, of D to the nearest product by ANOTHER
//                               maker (a maker's own variants, e.g. NotePin and NotePin S, are left out)
//   field reference R_f         median, over shelf products, of d_f to that same nearest product
//   index                       clamp(round(100 * (D / R - 0.5) / 2.5), 0, 100): the same curve as the
//                               novelty index, so an idea as close to a product as two rival products
//                               are to each other scores 20, and one three times further scores 100
//   field match                 d_f <= R_f "same", <= 1.5 R_f "close", otherwise "different"
//
// These rules were fixed before any measurement was run. An idea whose industry has no shelf yet
// gets covered: false and no number at all.
import { cosineDistance, type Vec } from "./novelty";
import { SHELF_FIELDS, type FieldMatch, type ShelfField, type ShelfFields, type ShelfPoint, type ShelfProduct, type ShelfState } from "./types";

export const FIELD_CLOSE_RATIO = 1.5;
export const NO_SHELF_LABEL = "No shelf for this industry. Novelty is measured against AIs only.";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round4 = (v: number) => Math.round(v * 1e4) / 1e4;
const mean = (xs: readonly number[]) => (xs.length ? xs.reduce((t, x) => t + x, 0) / xs.length : 0);
export function median(xs: readonly number[]): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** The text embedded for one field. The value alone: both sides of a comparison use the same field, so a label would only add shared noise. */
export const fieldText = (v: string) => v.replace(/\s+/g, " ").trim();

/** Every distinct text that needs a vector, for one embedding call. */
export function shelfTexts(products: readonly ShelfProduct[], ideas: readonly { fields: ShelfFields }[]): string[] {
  const all = new Set<string>();
  for (const x of [...products.map((p) => p.fields), ...ideas.map((i) => i.fields)]) for (const f of SHELF_FIELDS) all.add(fieldText(x[f]));
  return [...all];
}

type Lookup = (text: string) => Vec;

export function fieldDistances(a: ShelfFields, b: ShelfFields, vec: Lookup): Record<ShelfField, number> {
  return Object.fromEntries(SHELF_FIELDS.map((f) => [f, cosineDistance(vec(fieldText(a[f])), vec(fieldText(b[f])))])) as Record<ShelfField, number>;
}

export const combined = (d: Record<ShelfField, number>) => mean(SHELF_FIELDS.map((f) => d[f]));

export const shelfIndex = (dist: number, reference: number) => (reference > 0 ? clamp(Math.round((100 * (dist / reference - 0.5)) / 2.5), 0, 100) : 0);

export function fieldMatch(d: number, ref: number): FieldMatch {
  if (d <= ref) return "same";
  if (d <= FIELD_CLOSE_RATIO * ref) return "close";
  return "different";
}

/** The yardstick: how far a shelf product typically sits from its nearest rival (another maker). */
export function shelfReference(products: readonly ShelfProduct[], vec: Lookup): { reference: number; field_reference: Record<ShelfField, number>; pairs: { a: string; b: string; dist: number }[] } {
  const pairs: { a: string; b: string; dist: number; fields: Record<ShelfField, number> }[] = [];
  for (const p of products) {
    let best: (typeof pairs)[number] | null = null;
    for (const q of products) {
      if (q.id === p.id || q.maker === p.maker) continue;
      const fields = fieldDistances(p.fields, q.fields, vec);
      const dist = combined(fields);
      if (!best || dist < best.dist) best = { a: p.id, b: q.id, dist, fields };
    }
    if (best) pairs.push(best);
  }
  const field_reference = Object.fromEntries(SHELF_FIELDS.map((f) => [f, round4(median(pairs.map((x) => x.fields[f])))])) as Record<ShelfField, number>;
  return { reference: round4(median(pairs.map((x) => x.dist))), field_reference, pairs: pairs.map(({ a, b, dist }) => ({ a, b, dist: round4(dist) })) };
}

/** Two products closer to each other than this (combined distance) are a near-tie: no single "nearest" is named. */
export const NEAR_TIE = 0.01;

/** The products that are effectively as close as the nearest one (the nearest included). */
export function nearTies(p: ShelfPoint): string[] {
  if (!p.nearest || p.dist === null) return [];
  return [p.nearest, ...(p.runners_up ?? []).filter((r) => r.dist - p.dist! <= NEAR_TIE).map((r) => r.id)];
}

/**
 * The evidence rule, in code: a line counts as Evidence only when it cites a product that is on the
 * shelf AND that product carries at least one source link. Anything else (a model's opinion, a
 * product named from memory, a shelf product with no source) is an Assumption.
 */
export function claimKind(productId: string | null | undefined, products: readonly ShelfProduct[]): "evidence" | "assumption" {
  const p = productId ? products.find((x) => x.id === productId) : undefined;
  return p && p.sources.some((s) => /^https?:\/\/\S+$/.test(s.url)) ? "evidence" : "assumption";
}

export interface ShelfIdea {
  id: string;
  industry: string | null | undefined;
  fields: ShelfFields | null | undefined;
}

/** Measure every idea against the whole shelf. `covered` lists the industries that have a shelf. */
export function computeShelf(ideas: readonly ShelfIdea[], products: readonly ShelfProduct[], covered: ReadonlySet<string>, vec: Lookup, engine: string): ShelfState {
  const { reference, field_reference } = shelfReference(products, vec);
  const points: Record<string, ShelfPoint> = {};
  for (const idea of ideas) {
    if (!idea.fields || !idea.industry || !covered.has(idea.industry) || !products.length) {
      points[idea.id] = { covered: false, nearest: null, dist: null, index: null, fields: null };
      continue;
    }
    const ranked = products
      .map((p) => {
        const fields = fieldDistances(idea.fields!, p.fields, vec);
        return { id: p.id, dist: combined(fields), fields };
      })
      .sort((a, b) => a.dist - b.dist);
    const best = ranked[0];
    points[idea.id] = {
      covered: true,
      nearest: best.id,
      dist: round4(best.dist),
      index: shelfIndex(best.dist, reference),
      fields: Object.fromEntries(SHELF_FIELDS.map((f) => [f, { dist: round4(best.fields[f]), match: fieldMatch(best.fields[f], field_reference[f]) }])) as ShelfPoint["fields"],
      runners_up: ranked.slice(1, 3).map((r) => ({ id: r.id, dist: round4(r.dist) })),
    };
  }
  return { engine, computed_at: new Date().toISOString(), reference, field_reference, points };
}
