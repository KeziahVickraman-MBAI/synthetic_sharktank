// Stage 4 (Prototype): the design criteria review of one built 3D model, on the course's design
// dimensions (MGMT6114 "Criteria" slide):
//   Usability                     How easily can the user operate it?
//   Practicality                  How well does it serve real-world needs?
//     Functionality (engineering) What can it do?
//     Form                        What physical shape and structure does it have?
//   Aesthetics                    How appealing is it sensorially? (not including feel)
//     Feel                        How does the user experience it while interacting? (aesthetics and usability)
// Each gets a score from 1 to 10 and one sentence of evidence from THIS design, like the slide's
// teapot examples. A live run asks a model (prompts/tank_design_review.v*.md) with the idea, the
// shape program and the engine's measurements; a sample run uses `estimateReview`, a scripted
// estimate from the same measurements. Pure: safe on the server, in the browser and in tests.
import { z } from "zod";
import type { Idea, Model3D, PrintReport, ShapeProgram } from "./types";

export const DESIGN_KEYS = ["usability", "practicality", "functionality", "form", "aesthetics", "feel"] as const;
export type DesignKey = (typeof DESIGN_KEYS)[number];

export interface DesignDimension {
  key: DesignKey;
  label: string;
  note: string | null; // the slide's aside, e.g. "engineering-like"
  question: string;
  parent: DesignKey | null; // a sub-dimension sits under its parent
}

/** In the slide's order. The three headline scores are the ones with no parent. */
export const DESIGN_DIMENSIONS: readonly DesignDimension[] = [
  { key: "usability", label: "Usability", note: null, question: "How easily can the user operate it?", parent: null },
  { key: "practicality", label: "Practicality", note: null, question: "How well does it serve real-world needs?", parent: null },
  { key: "functionality", label: "Functionality", note: "engineering-like", question: "What can it do?", parent: "practicality" },
  { key: "form", label: "Form", note: null, question: "What physical shape and structure does it have?", parent: "practicality" },
  { key: "aesthetics", label: "Aesthetics", note: "not including feel", question: "How appealing is it sensorially?", parent: null },
  { key: "feel", label: "Feel", note: "aesthetics and usability while in use", question: "How does the user experience it while interacting?", parent: "aesthetics" },
];
export const HEADLINE_KEYS: readonly DesignKey[] = DESIGN_DIMENSIONS.filter((d) => !d.parent).map((d) => d.key);
export const DESIGN_MAX = 10;

const Item = z.object({
  score: z.number().int().min(1).max(10).describe("1 (poor) to 10 (excellent)"),
  reason: z.string().describe("One sentence of evidence from this design: name a part, a size or a measurement."),
});
export const DesignReviewOutput = z.object({
  usability: Item,
  practicality: Item,
  functionality: Item,
  form: Item,
  aesthetics: Item,
  feel: Item,
  summary: z.string().describe("One sentence: the design's strongest and weakest dimension."),
  improve: z.string().describe("One concrete change to the 3D model that would raise the weakest score."),
});
export type DesignReviewReply = z.infer<typeof DesignReviewOutput>;

export interface DesignScore {
  score: number;
  reason: string;
}
export interface DesignReview {
  scores: Record<DesignKey, DesignScore>;
  summary: string;
  improve: string;
  /** The built model it was scored on: a review whose hash differs from the model's is out of date. */
  hash: string | null;
  values: Record<string, number>;
  provider: Idea["provider"] | null; // null for the scripted estimate
  model: string; // "demo" for the scripted estimate
  demo: boolean;
  prompt_version: string | null;
  at: string;
}

export const reviewIsCurrent = (m: Model3D | null | undefined): boolean => !!m?.review && !!m.hash && m.review.hash === m.hash;

const clamp = (n: number) => Math.max(1, Math.min(DESIGN_MAX, Math.round(n)));
const mm = (n: number) => `${Math.round(n)} mm`;

// Part names say what a part is for (and, in the product view, its finish): see prompts/tank_cad.
const CONTROL = /button|dial|knob|switch|slider|toggle|key|touch|press|trigger|wheel/;
const GRIP = /grip|handle|notch|thumb|finger|strap|loop|lanyard|clip|hook|lip/;
const SENSE = /mic|microphone|speaker|grille|grill|lens|camera|sensor|led|light|lamp|screen|display|window|port|usb|socket|slot|vent|antenna|pad|charger|coil/;
const FINISH = /graphite|aluminium|aluminum|bamboo|oak|walnut|wood|coral|felt|fabric|glass|steel|brass|copper|rubber|silicone|ceramic|stone|leather|matte|gloss|chrome|white|black|cream|sage|navy/g;

/** What the 3D engine measured and what the parts are, in plain text for the prompt. */
export function designFacts(program: ShapeProgram, values: Record<string, number>, report: PrintReport): string {
  const [l, w, h] = report.bbox_mm;
  return [
    "SLIDERS",
    ...program.params.map((p) => `- ${p.label} (${p.key}): ${values[p.key] ?? p.value}`),
    "",
    "PARTS, IN BUILD ORDER (add joins, cut removes)",
    ...program.parts.map((p, k) => `${k + 1}. ${p.op} ${p.shape} "${p.name}" size [${p.size.join(", ")}]${p.round !== "0" ? ` round ${p.round}` : ""}${p.repeat > 1 ? ` x${p.repeat} around the axis` : ""}`),
    "",
    "MEASURED BY THE 3D ENGINE",
    `- Size: ${mm(l)} x ${mm(w)} x ${mm(h)} (length x width x height)`,
    `- Weight: about ${Math.round(report.est_grams)} g printed in PLA`,
    `- Flat area on the table: ${Math.round(report.footprint_mm2)} mm2`,
    `- Overhang steeper than 45 degrees: ${Math.round(report.overhang_pct)}% of the surface`,
    `- One solid piece: ${report.components === 1 ? "yes" : `no, ${report.components} pieces`}; watertight: ${report.watertight ? "yes" : "no"}; printable as it is: ${report.printable ? "yes" : "no"}`,
    ...(program.notes ? ["", `DESIGNER'S NOTES: ${program.notes}`] : []),
  ].join("\n");
}

/**
 * The scripted estimate for sample runs: the same six scores, worked out from the measured size,
 * weight, footprint, overhang and the parts' names. Deterministic, so a sample run always shows
 * the same review for the same model.
 */
export function estimateReview(idea: Idea, program: ShapeProgram, report: PrintReport): DesignReviewReply {
  const names = program.parts.map((p) => p.name.toLowerCase());
  const [l, w, h] = report.bbox_mm;
  const big = Math.max(l, w, h);
  const small = Math.min(l, w, h);
  const grams = report.est_grams;
  const controls = names.filter((n) => CONTROL.test(n));
  const grips = names.filter((n) => GRIP.test(n));
  const senses = names.filter((n) => SENSE.test(n));
  const finishes = [...new Set(names.flatMap((n) => n.match(FINISH) ?? []))];
  const rounded = program.parts.filter((p) => p.op === "add" && p.round !== "0" && p.round.trim() !== "").length;
  const roundish = program.parts.some((p) => p.op === "add" && (p.shape === "cylinder" || p.shape === "sphere" || p.shape === "torus"));
  const soft = rounded > 0 || roundish;
  const stable = report.footprint_mm2 / Math.max(1, l * w); // share of its outline that rests on the table
  const handheld = big <= 140 && grams <= 350;
  const first = (list: string[]) => (list[0] ? `“${list[0]}”` : "");

  const usability = clamp(4 + (controls.length ? 1 : 0) + (grips.length ? 1 : 0) + (handheld ? 1 : 0) + (stable >= 0.5 ? 1 : 0) - (big > 200 ? 1 : 0) - (small < 6 && !handheld ? 1 : 0));
  const functionality = clamp(3 + Math.min(3, (senses.length + controls.length) * 0.75) + (report.printable ? 0.5 : 0) + (program.parts.length >= 6 ? 0.5 : 0));
  const form = clamp(3 + (report.printable ? 1.5 : 0) + (report.components === 1 ? 0.5 : 0) + (report.overhang_pct <= 15 ? 1 : 0) + (report.overhang_pct <= 5 ? 0.5 : 0) + (program.parts.length >= 4 && program.parts.length <= 12 ? 1 : 0) + (stable >= 0.5 ? 0.5 : 0) - (report.watertight ? 0 : 1));
  const practicality = clamp((functionality + form) / 2 - (senses.length ? 0 : 1) - (report.fits_bed ? 0 : 1));
  const ratio = big / Math.max(1, small);
  const aesthetics = clamp(4 + Math.min(2, finishes.length * 0.75) + (soft ? 1 : 0) + (ratio >= 1.4 && ratio <= 12 ? 0.5 : 0) - (program.parts.length < 3 ? 1 : 0));
  const feel = clamp((usability + aesthetics) / 2 + (soft ? 0 : -1) + (grips.length ? 0.5 : 0) - (grams >= 30 && grams <= 400 ? 0 : 1));

  const parts = `${program.parts.length} part${program.parts.length === 1 ? "" : "s"}`;
  const scores = { usability, practicality, functionality, form, aesthetics, feel };
  const ranked = (Object.keys(scores) as DesignKey[]).sort((a, b) => scores[a] - scores[b]);
  const label = (k: DesignKey) => DESIGN_DIMENSIONS.find((d) => d.key === k)!.label.toLowerCase();
  const weakest = ranked[0];
  const fix: Record<DesignKey, string> = {
    usability: grips.length ? "Make the main control larger and raise it so it can be found without looking." : "Add a thumb notch or grip ridge where the hand holds it, so it can be picked up and used one-handed.",
    practicality: "Add the one missing working feature (a charging pad, a port or a speaker grille) as a named cut, so the model shows how it is used every day.",
    functionality: "Model each working part as its own named piece (microphone holes, the button, the status light), so the model shows what the device can do.",
    form: report.printable ? "Cut the overhang under the top edges with a chamfer so it prints without supports." : `Fix the printability check first: ${report.warnings[0] ?? "it fails a blocking check"}.`,
    aesthetics: soft ? "Give the top a second finish (a fabric or bamboo panel) so the product reads as finished, not as a printed block." : "Round the vertical edges and add a contrasting top panel so it looks like a finished product.",
    feel: "Round every edge the hand touches and keep its weight between 60 and 250 g so it feels solid but easy to hold.",
  };

  return {
    usability: {
      score: usability,
      reason: `${handheld ? `At ${mm(big)} and about ${Math.round(grams)} g it is held in one hand` : `At ${mm(big)} across it stays on a surface rather than in the hand`}${controls.length ? `, with ${first(controls)} to operate it` : ", but no button or dial is modelled, so how to operate it is not shown"}.`,
    },
    practicality: { score: practicality, reason: `Brings together ${functionality >= form ? "what it can do" : "a sound printed shape"} (${functionality}/10 functionality, ${form}/10 form)${report.fits_bed ? "" : ", though it is too large for a desktop printer"}.` },
    functionality: {
      score: functionality,
      reason: senses.length || controls.length ? `The model shows its working parts: ${[...senses, ...controls].slice(0, 3).map((n) => `“${n}”`).join(", ")}.` : `None of its ${parts} is a visible working feature (no microphone, light, button or port), so what “${idea.name}” does is told rather than shown.`,
    },
    form: {
      score: form,
      reason: `${mm(l)} x ${mm(w)} x ${mm(h)} in ${parts}, ${report.components === 1 ? "one solid piece" : `${report.components} separate pieces`}, ${Math.round(report.overhang_pct)}% overhang${report.printable ? ", and it prints as it is" : ", and it does not print yet"}.`,
    },
    aesthetics: {
      score: aesthetics,
      reason: finishes.length ? `${finishes.length === 1 ? "A" : "Several"} named finish${finishes.length === 1 ? "" : "es"} (${finishes.slice(0, 3).join(", ")})${soft ? " with rounded edges" : " on hard, square edges"}.` : `No named finish, so it shows as a plain printed shape${soft ? ", softened by its rounded edges" : " with square edges"}.`,
    },
    feel: {
      score: feel,
      reason: `${soft ? "Rounded edges where the hand touches" : "Square edges where the hand touches"} and about ${Math.round(grams)} g${grips.length ? `; ${first(grips)} gives the fingers a place to rest` : ""}.`,
    },
    summary: `Strongest on ${label(ranked[ranked.length - 1])}, weakest on ${label(weakest)}.`,
    improve: fix[weakest],
  };
}

/** The stored review from a reply. */
export function toReview(reply: DesignReviewReply, m: Pick<Model3D, "hash" | "values">, who: { provider: DesignReview["provider"]; model: string; demo: boolean; prompt_version: string | null }, at = new Date().toISOString()): DesignReview {
  const scores = Object.fromEntries(DESIGN_KEYS.map((k) => [k, { score: clamp(reply[k].score), reason: reply[k].reason.trim() }])) as Record<DesignKey, DesignScore>;
  return { scores, summary: reply.summary.trim(), improve: reply.improve.trim(), hash: m.hash, values: { ...m.values }, ...who, at };
}
