// Scripted shape programs for DEMO MODE (Stage 4, Prototype). Hand-written, printable models for
// the ideas of the example brief (AI-native home devices), and a generator that turns any other
// idea into a device housing with the features its form text names (light ring, press plate,
// speaker grille, microphone holes, screen, card slot, magnet pocket, charging port).
// Every part has a plain name: the Prototype screen lists them and highlights each one on the model.
// Every program here is checked by tests/tank-cad.cjs and was built by the real CAD engine.
// Pure data and functions: safe in the browser, on the server and in tests.
import { printSize } from "../shape";
import type { Idea, ShapeParam, ShapePart, ShapeProgram } from "../types";

import { add, cut, P } from "./kit";
import { PRODUCT_HAND } from "./products";

// ---------- hand-written models ----------
// Only the obvious answers have one. The example's own ideas take the generic device housing below,
// built from the features their description names.

const HAND: Record<string, () => ShapeProgram> = {
  ...PRODUCT_HAND,
  // ---------- the obvious answers (what any AI suggests) ----------
  "AI Voice Note Recorder": () => ({
    params: [P("card_l", "Length", 86, 70, 100), P("card_w", "Width", 54, 40, 64), P("card_t", "Thickness", 6, 5, 10)],
    parts: [
      add("recorder card", "box", ["card_l", "card_w", "card_t"], { round: 6 }),
      add("record button", "cylinder", [8, 7, 1.5], { at: ["card_l / 2 - 12", 0, "card_t - 0.5"] }),
      cut("status light", "cylinder", [4, 4, 2], { at: ["card_l / 2 - 24", 0, "card_t - 1"] }),
      cut("microphone hole", "cylinder", [1.5, 1.5, 3], { at: ["-(card_l / 2) + 8", 0, "card_t - 2"] }),
      cut("magnetic back recess", "box", ["card_l - 20", "card_w - 20", 2], { at: [0, 0, -1] }),
    ],
    notes: "AI Voice Note Recorder: print flat, no supports. The obvious answer: a thin card with one button, like every AI note-taker on sale.",
  }),
  "AI Family Calendar Display": () => ({
    params: [P("frame_l", "Length", 210, 160, 215), P("frame_w", "Width", 137, 100, 150), P("frame_t", "Thickness", 22, 14, 30)],
    parts: [
      add("display frame", "box", ["frame_l", "frame_w", "frame_t"], { round: 10 }),
      cut("touchscreen", "box", ["frame_l - 30", "frame_w - 30", 4], { at: [0, 0, "frame_t - 3"] }),
      cut("microphone hole", "cylinder", [3, 3, 4], { at: [0, "frame_w / 2 - 8", "frame_t - 3"] }),
      cut("wall bracket slot", "box", [60, 10, 6], { at: [0, "frame_w / 4", -1] }),
    ],
    notes: "AI Family Calendar Display: shown at 80% of its 260 mm size. Print flat, screen side up, no supports.",
  }),
  "AI Home Assistant Speaker": () => ({
    params: [P("body_d", "Diameter", 100, 80, 120), P("body_h", "Height", 120, 90, 150), P("grille_h", "Grille height", 80, 50, 100)],
    parts: [
      add("speaker body", "cylinder", ["body_d", "body_d", "body_h"]),
      cut("fabric grille grooves", "box", [8, 3, "grille_h"], { at: ["body_d / 2", 0, 6], repeat: 24 }),
      cut("light ring", "torus", ["body_d - 2", 4], { at: [0, 0, "body_h - 10"] }),
      add("top button", "cylinder", [20, 18, 3], { at: [0, 0, "body_h - 0.5"] }),
      cut("cable notch", "box", [12, 14, 10], { at: [0, "body_d / 2", -1] }),
    ],
    notes: "AI Home Assistant Speaker: print upright, no supports. The obvious answer: a cylinder speaker like every smart speaker on the page.",
  }),
  "AI Storytelling Speaker": () => ({
    params: [P("cube_w", "Width", 110, 90, 130), P("cube_h", "Height", 90, 70, 110), P("grille_d", "Grille diameter", 60, 40, 64)],
    parts: [
      add("speaker body", "box", ["cube_w", "cube_w", "cube_h"], { round: 30 }),
      add("story button", "cylinder", [30, 28, 4], { at: [0, 0, "cube_h - 0.5"] }),
      cut("speaker grille, outer ring", "torus", ["grille_d", 4], { at: [0, "-(cube_w / 2) + 2.5", "cube_h * 0.45"], rot: [90, 0, 0] }),
      cut("speaker grille, inner ring", "torus", ["grille_d * 0.5", 4], { at: [0, "-(cube_w / 2) + 2.5", "cube_h * 0.45"], rot: [90, 0, 0] }),
      cut("speaker centre", "cylinder", [10, 10, 6], { at: [0, "-(cube_w / 2) + 4", "cube_h * 0.45"], rot: [90, 0, 0] }),
    ],
    notes: "AI Storytelling Speaker: print upright, no supports. The obvious answer: a rounded speaker with one big button.",
  }),
  "AI Translator Device": () => ({
    params: [P("bar_l", "Length", 120, 100, 140), P("bar_w", "Width", 50, 40, 60), P("bar_t", "Thickness", 14, 10, 18)],
    parts: [
      add("translator body", "box", ["bar_l", "bar_w", "bar_t"], { round: 8 }),
      cut("screen", "box", [60, "bar_w - 10", 3], { at: ["-(bar_l / 2) + 40", 0, "bar_t - 2"] }),
      add("button, your language", "cylinder", [10, 9, 2], { at: ["bar_l / 2 - 22", 10, "bar_t - 0.5"] }),
      add("button, their language", "cylinder", [10, 9, 2], { at: ["bar_l / 2 - 22", -10, "bar_t - 0.5"] }),
      cut("speaker slot", "box", [3, 20, 3], { at: ["bar_l / 2 - 8", 0, "bar_t - 2"] }),
    ],
    notes: "AI Translator Device: print flat, no supports. The obvious answer: a phone-shaped bar with two talk buttons.",
  }),
};

/** Other names for the same hand-written model: another lane's copy of an obvious answer, or an augmented version. */
const ALIASES: Record<string, string> = {
  "NoteMate AI Voice Recorder": "AI Voice Note Recorder",
  "AI Voice Recorder": "AI Voice Note Recorder",
  "FamilyHub AI Calendar Display": "AI Family Calendar Display",
  "HomeMind AI Assistant Speaker": "AI Home Assistant Speaker",
  "AI Assistant Speaker": "AI Home Assistant Speaker",
  "Echo Card Duo": "Echo Card",
  "Wonder Jar Duet": "Wonder Jar",
  "Dialect Bridge Keeper": "Dialect Bridge",
};

export const HAND_WRITTEN = Object.keys(HAND);

/** The hand-written program for a name, an alias or a later version ("Echo Card Mark 2", "Echo Card 2"). */
function handFor(name: string): (() => ShapeProgram) | null {
  const n = name.trim();
  const base = n.replace(/\s+(?:Mark\s+)?\d+$/i, "");
  for (const key of [n, base]) {
    if (HAND[key]) return HAND[key];
    if (ALIASES[key]) return HAND[ALIASES[key]];
  }
  return null;
}

// ---------- a familiar form for any other idea ----------

export type Archetype = "vessel" | "tray" | "saucer" | "bowl" | "rail" | "stand" | "ring";

const WORDS: [Archetype, RegExp][] = [
  ["tray", /\b(tray|box|caddy|organi[sz]er|crate|drawer|trough|planter box|case|bin)\b/],
  ["saucer", /\b(saucer|disc|disk|coaster|plate|dish|mat|pad|lid|base)\b/],
  ["bowl", /\b(pod|dome|bowl|shell|capsule|bulb|nest)\b/],
  ["rail", /\b(rail|bar|rod|rack|strip|beam|track|shelf|ledge)\b/],
  ["stand", /\b(stand|dock|holder|cradle|easel|rest|mount|bracket|prop)\b/],
  ["ring", /\b(ring|hook|hoop|loop|clip|hanger|band|collar)\b/],
  ["vessel", /\b(pot|planter|cup|vase|vessel|bucket|mug|tumbler|jar|bottle|basket|container|canister|keeper|kit|tower|stack|sleeve)\b/],
];

/** Which familiar form an idea is closest to: its name decides first, then its form text, then its proportions. */
export function archetypeOf(idea: Pick<Idea, "name" | "form" | "dimensions">): Archetype {
  const words = idea.name.toLowerCase().split(/\s+/).reverse(); // the last word of a name is usually the kind of thing
  for (const word of words) for (const [kind, re] of WORDS) if (re.test(word)) return kind;
  const form = (idea.form ?? "").toLowerCase();
  for (const [kind, re] of WORDS) if (re.test(form)) return kind;
  const { l, w, h } = printSize(idea);
  if (h < 0.3 * Math.min(l, w)) return Math.abs(l - w) < 0.25 * Math.max(l, w) ? "saucer" : "tray";
  return Math.max(l, w) > 2.2 * Math.min(l, w) && h < 0.6 * Math.max(l, w) ? "tray" : "vessel";
}

const range = (key: string, label: string, v: number, lo = 10, hi = 200): ShapeParam => {
  const value = Math.round(v);
  const min = Math.max(lo, Math.round(value * 0.65));
  return P(key, label, value, min, Math.max(min + 4, Math.min(hi, Math.round(value * 1.35))));
};

/** The features a description names, in the order they are placed. */
const FEATURES: [string, RegExp][] = [
  ["light", /light ring|light strip|\bleds?\b|glow|lights? up/],
  ["button", /press plate|button|press\b|touch pad/],
  ["screen", /screen|display|e-?ink|window/],
  ["mic", /microphone|\bmics?\b|listens?/],
  ["speaker", /speaker|grille|says|speaks|plays/],
  ["slot", /card slot|\bslot\b|prints?\b/],
  ["magnet", /magnet/],
  ["port", /charging|usb|\bport\b|cable/],
];

/**
 * A device housing for any idea without a hand-written model: a round puck or a rounded box,
 * sized from the idea, with the features its form, description and parts name.
 */
// A palette for a housing with no hand-written model, so no two ideas come out as the same white blob:
// the material the idea names when it names one, otherwise a body and a control colour picked from
// its name (the same idea always gets the same colours). The words are read by src/lib/tank/finish.ts.
const BODIES = ["graphite", "sage", "navy", "", "clay", "graphite"];
const CONTROLS = ["coral", "mint", "sun", "sky"];

export function housingPalette(name: string, text: string): { body: string; control: string } {
  const h = [...name].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const named = /\b(bamboo|wood|wooden|oak)\b/.test(text) ? "bamboo" : /\b(aluminium|aluminum|anodised|anodized)\b/.test(text) ? "aluminium" : /\b(white|ceramic)\b/.test(text) ? "" : null;
  return { body: named ?? BODIES[h % BODIES.length], control: CONTROLS[(h >>> 3) % CONTROLS.length] };
}
const withColour = (colour: string, name: string) => (colour ? `${colour} ${name}` : name);

function deviceProgram(idea: Pick<Idea, "name" | "form" | "dimensions"> & Partial<Pick<Idea, "description" | "materials">>): ShapeProgram {
  const { l, w, h, scale } = printSize(idea);
  const text = `${idea.form ?? ""} ${idea.description ?? ""} ${(idea.materials ?? []).join(" ")}`.toLowerCase();
  const kind = archetypeOf(idea);
  const round = /\b(disc|disk|cylinder|round|puck|dome|jar|bowl|circular)\b/.test(text) || (["saucer", "bowl", "vessel", "ring"].includes(kind) && Math.abs(l - w) < 0.25 * Math.max(l, w));
  const height = Math.max(14, h);
  const has = new Set(FEATURES.filter(([, re]) => re.test(text)).map(([k]) => k));
  // Every AI device here listens and shows that it is listening (the brief asks for it), and one
  // without a screen is worked by a button: so a light, a microphone and (without a screen) a button.
  has.add("light").add("mic");
  if (!has.has("screen")) has.add("button");
  const thin = height < 16;
  const { body, control } = housingPalette(idea.name, text);
  const housing = withColour(body, "housing");
  const button = withColour(control, "press button");
  const fit = scale < 1 ? ` Shown at ${Math.round(scale * 100)}% of full size so it fits the printer.` : "";
  const parts: ShapePart[] = [];
  let params: ShapeParam[];

  if (round) {
    const d = Math.max(36, Math.round((l + w) / 2));
    params = [range("body_d", "Diameter", d, 30), range("body_h", "Height", height, 12, 190), P("top_d", "Button diameter", Math.round(d * 0.4), Math.max(8, Math.round(d * 0.2)), Math.round(d * 0.5))];
    parts.push(add(housing, "cylinder", ["body_d", "body_d * 0.96", "body_h"]));
    if (!thin) parts.push(cut("base seam", "torus", ["body_d - 1", 1.6], { at: [0, 0, "body_h * 0.16"] }));
    if (has.has("light")) parts.push(cut("light ring", "torus", ["body_d * 0.96 - 4", 4], { at: [0, 0, "body_h - 2"] }));
    if (has.has("button") && !has.has("screen")) parts.push(add(button, "cylinder", ["top_d", "top_d - 2", 3], { at: [0, 0, "body_h - 0.5"] }));
    if (has.has("screen")) parts.push(cut("screen", "box", ["body_d * 0.5", "body_d * 0.36", 3], { at: [0, 0, "body_h - 2"] }));
    if (has.has("mic")) parts.push(cut("microphone holes", "cylinder", [2.5, 2.5, thin ? 3 : 5], { at: ["body_d * 0.33", 0, thin ? "body_h - 2" : "body_h - 4"], repeat: 4 }));
    if (has.has("speaker") && !thin) parts.push(cut("speaker slots", "box", [10, 3, "body_h * 0.35"], { at: ["body_d * 0.48 - 2", 0, "body_h * 0.15"], repeat: 8 }));
    if (has.has("slot") && !thin) parts.push(cut("side slot", "box", ["body_d * 0.6", "body_d * 0.3", 3], { at: [0, "body_d * 0.5", "body_h * 0.5"] }));
    if (has.has("magnet")) parts.push(cut("magnet pocket", "cylinder", ["body_d * 0.4", "body_d * 0.4", 3], { at: [0, 0, -1] }));
    if (has.has("port") && !thin) parts.push(cut("charging port", "box", [10, 12, 5], { at: [0, "-(body_d * 0.48)", 1.5] }));
  } else {
    params = [range("length", "Length", Math.max(40, l), 30), range("width", "Width", Math.max(30, w), 24), range("height", "Height", height, 12, 190)];
    parts.push(add(housing, "box", ["length", "width", "height"], { round: "min(length, width) * 0.15" }));
    if (has.has("light")) parts.push(cut("light strip", "box", ["length * 0.6", 3, 3], { at: [0, "-(width / 2) + 1", thin ? "height * 0.4" : "height - 6"] }));
    if (has.has("screen")) parts.push(cut("screen", "box", ["length * 0.45", "width * 0.6", 3], { at: ["-(length * 0.15)", 0, "height - 2"] }));
    if (has.has("button")) parts.push(add(button, "cylinder", ["min(length, width) * 0.3", "min(length, width) * 0.28", 3], { at: [has.has("screen") ? "length * 0.3" : 0, 0, "height - 0.5"] }));
    if (has.has("mic")) parts.push(cut("microphone holes", "cylinder", [2.5, 2.5, thin ? 3 : 5], { at: ["length * 0.38", "width * 0.3", thin ? "height - 2" : "height - 4"], repeat: 2 }));
    if (has.has("speaker") && !thin) parts.push(cut("speaker slots", "box", ["length * 0.5", 4, 4], { at: [0, "-(width / 2)", "height * 0.25"], repeat: 2 }));
    if (has.has("slot") && !thin) parts.push(cut("side slot", "box", ["length * 0.3", "width * 0.7", 3], { at: ["length / 2", 0, "height * 0.5"] }));
    if (has.has("magnet")) parts.push(cut("magnet pocket", "box", ["length * 0.5", "width * 0.5", 3], { at: [0, 0, -1] }));
    if (has.has("port") && !thin) parts.push(cut("charging port", "box", [12, 10, 5], { at: ["-(length / 2)", 0, 1.5] }));
  }
  const named = parts.slice(1).map((p) => p.name);
  return {
    params,
    parts,
    notes: `A scripted sample form for ${idea.name}: a ${round ? "round" : "rounded"} housing${named.length ? ` with ${named.join(", ")}` : ""}, read from its description. Print upright, no supports.${fit}`,
  };
}

/** The scripted shape program for an idea: hand-written when the idea is one of the example's, otherwise a device housing sized to it. */
export function demoProgram(idea: Pick<Idea, "name" | "form" | "dimensions"> & Partial<Pick<Idea, "description" | "materials">>): ShapeProgram {
  return (handFor(idea.name) ?? (() => deviceProgram(idea)))();
}
