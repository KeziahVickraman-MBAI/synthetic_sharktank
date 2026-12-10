// Hand-written models of the example's AI gadgets, drawn to look like the finished product on a shelf
// (docs/reference-products.md): a moulded shell with a flush glass screen, a glowing light line, a fabric
// speaker grille, a coloured control. Part names are chosen so the viewer gives each part its material
// (src/lib/tank/finish.ts): "light ..." glows, "... screen" is glass, "... grille" is fabric,
// "press/record/... button" is the accent colour, "rubber ..." is soft, "steel ..." and "brass ..." are metal.
// Each product has its own palette (graphite and aluminium, navy and coral, bamboo and sage ...): a colour or
// material word in a part's name picks it. Every program builds into one connected solid that fits a
// 220 x 220 x 250 mm printer at every slider value (checked against the real CAD engine and by tests/tank-cad.cjs).
// Pure data: safe in the browser, on the server and in tests.
import type { ShapeProgram } from "../types";
import { add, cut, P, pocket } from "./kit";

// ---------- Doc Slip: a card-thin clip that keeps only a doctor's instructions ----------

function docSlip(o: { name: string; clip?: boolean; speaker?: boolean; note: string }): ShapeProgram {
  return {
    params: [P("l", "Length", 86, 70, 100), P("w", "Width", 54, 44, 64), P("t", "Thickness", 5.5, 5, 9, 0.5)],
    parts: [
      add("graphite card shell", "box", ["l", "w", "t"], { round: 8 }),
      add("aluminium side band", "box", ["l + 0.6", "w + 0.6", 1.4], { at: [0, 0, "t / 2 - 0.7"], round: 8.3 }),
      add("coral record button", "box", [18, 8, 1.6], { at: ["l / 2 - 20", "w / 2 - 12", "t - 0.4"], round: 4 }),
      pocket("status light", "cylinder", [3.5, 3.5], { top: "t", depth: 1.2, at: ["l / 2 - 36", "w / 2 - 12"] }),
      pocket("light line", "box", [30, 1.6], { top: "t", depth: 1.2, at: ["-(l / 2) + 28", "w / 2 - 12"] }),
      add("aluminium logo plate", "box", [16, 5, 0.5], { at: ["-(l / 2) + 24", "-(w / 2) + 12", "t - 0.2"], round: 2 }),
      cut("microphone hole", "cylinder", [1.4, 1.4, 3], { at: ["-(l / 2) + 10", "-(w / 2) + 10", "t - 2"] }),
      cut("microphone hole", "cylinder", [1.4, 1.4, 3], { at: ["-(l / 2) + 10", "-(w / 2) + 15", "t - 2"] }),
      add("rubber back pad", "box", ["l - 24", "w - 18", 1], { at: [0, 0, -0.7], round: 6 }),
      ...(o.clip ? [add("aluminium pocket clip", "box", [40, 12, 1.8], { at: [-8, 0, -2.4], round: 3 })] : []),
      ...(o.speaker ? [pocket("speaker grille", "box", [30, 2.4], { top: "t", depth: 1.2, at: ["l / 2 - 22", "-(w / 2) + 10"] })] : []),
    ],
    notes: o.note,
  };
}

// ---------- Holdfast: a key-ring tag that holds a promise until it is kept ----------

function holdfast(o: { name: string; chime?: boolean }): ShapeProgram {
  return {
    params: [P("l", "Length", 55, 45, 65), P("w", "Width", 35, 28, 42), P("t", "Thickness", 12, 9, 16)],
    parts: [
      add("navy tag shell", "box", ["l", "w", "t"], { round: 14 }),
      add("aluminium key ring", "torus", [18, 3], { at: ["-(l / 2) - 3", 0, "t / 2 - 1.5"] }),
      add("coral squeeze pad", "box", ["l - 22", "w - 12", 1.6], { at: [0, 0, "t - 0.5"], round: 9 }),
      pocket("status light", "box", [10, 2.2], { top: "t + 1.1", depth: 1.2, at: ["l / 2 - 13", "w / 2 - 6"] }),
      cut("microphone hole", "cylinder", [1.8, 1.8, 3], { at: ["l / 2 - 8", 0, "t - 2"] }),
      ...(o.chime ? [pocket("speaker grille", "cylinder", [12, 12], { top: "t + 1.1", depth: 1.2, at: ["-(l / 2) + 20", 0] })] : []),
    ],
    notes: `${o.name}: print with the pad side up, no supports. The key ring is a loop in the same plastic; the real tag takes a steel split ring.`,
  };
}

// ---------- Lockgate: a slim door-frame strip that plays each person's messages ----------

function lockgate(): ShapeProgram {
  return {
    params: [P("l", "Length", 210, 160, 215, 5), P("w", "Width", 28, 22, 36), P("t", "Thickness", 16, 12, 22)],
    parts: [
      add("door strip", "box", ["l", "w", "t"], { round: 12 }),
      add("aluminium press bar", "box", ["l * 0.36", "w - 12", 1.8], { at: [0, 0, "t - 0.6"], round: 6 }),
      pocket("speaker grille", "box", [46, "w - 14"], { top: "t", depth: 1.6, at: ["l / 2 - 38", 0] }),
      pocket("radar screen", "box", [30, "w - 14"], { top: "t", depth: 1.6, at: ["-(l / 2) + 30", 0] }),
      pocket("light line", "box", ["l * 0.16", 2.2], { top: "t", depth: 1.4, at: ["-(l * 0.3)", 0] }),
      cut("microphone hole", "cylinder", [2, 2, 3], { at: ["l * 0.3", 0, "t - 2"] }),
      add("aluminium end cap", "box", [8, "w + 0.6", "t + 0.6"], { at: ["l / 2 - 4", 0, -0.3], round: 3 }),
      add("aluminium end cap", "box", [8, "w + 0.6", "t + 0.6"], { at: ["-(l / 2) + 4", 0, -0.3], round: 3 }),
      add("rubber back pad", "box", ["l - 40", "w - 10", 1], { at: [0, 0, -0.7], round: 5 }),
    ],
    notes: "Lockgate: print flat, no supports. Shown at 70% of the real 300 mm strip so it fits the print bed; it sticks to a door frame with the adhesive back.",
  };
}

// ---------- Switchyard: a dining-table puck that routes plans to calendars ----------

function switchyard(): ShapeProgram {
  return {
    params: [P("d", "Diameter", 140, 110, 180), P("base_h", "Base height", 24, 18, 32), P("top_h", "Top height", 12, 8, 18)],
    parts: [
      add("graphite puck base", "cylinder", ["d", "d - 6", "base_h"]),
      add("bamboo turning top", "cylinder", ["d - 20", "d - 24", "top_h"], { at: [0, 0, "base_h - 0.5"] }),
      add("rubber foot", "cylinder", ["d - 40", "d - 40", 2], { at: [0, 0, -1.6] }),
      cut("light ring", "torus", ["d - 11", 3.2], { at: [0, 0, "base_h - 2.4"] }),
      pocket("pointer light", "cylinder", [7, 7], { top: "base_h + top_h - 0.5", depth: 1.2 }),
      cut("microphone hole", "cylinder", [2.2, 2.2, 3], { at: ["d / 2 - 17", 0, "base_h + top_h - 2.5"], repeat: 6 }),
      cut("grip groove", "box", [3, 1.8, "top_h - 3"], { at: ["(d - 22) / 2", 0, "base_h + 1.5"], repeat: 24 }),
      cut("seam groove", "torus", ["d - 3", 1.4], { at: [0, 0, "base_h / 2 - 0.7"] }),
    ],
    notes: "Switchyard: print the base up, no supports. The top is fused for a show model; the real one turns on a ring of ball bearings.",
  };
}

// ---------- Beadline: a fridge light bar with a column per family member ----------

function beadline(): ShapeProgram {
  const col = (k: number) => `(${k} - 1.5) * (l - 120) / 3`;
  return {
    params: [P("l", "Length", 210, 170, 215, 5), P("w", "Width", 46, 36, 56), P("t", "Thickness", 16, 12, 22)],
    parts: [
      add("bar body", "box", ["l", "w", "t"], { round: 14 }),
      ...[0, 1, 2, 3].map((k) => pocket("light column", "box", [16, "w - 22"], { top: "t", depth: 1.6, at: [col(k), 3] })),
      ...["coral", "mint", "sun", "sky"].map((c, k) => add(`${c} name tab`, "box", [16, 5, 0.9], { at: [col(k), "-(w / 2) + 8", "t - 0.3"], round: 2 })),
      pocket("speaker grille", "cylinder", [14, 14], { top: "t", depth: 1.4, at: ["l / 2 - 18", 0] }),
      add("rubber strip", "box", ["l - 40", "w - 20", 1], { at: [0, 0, -0.7], round: 5 }),
    ],
    notes: "Beadline: print flat, no supports. Shown at two thirds of the real 320 mm bar so it fits the print bed. The real bar holds twelve addressable LEDs behind the diffuser and sticks to the fridge with a magnet strip.",
  };
}

// ---------- Bagcast: a school-bag tag with an e-ink screen ----------

function bagcast(): ShapeProgram {
  return {
    params: [P("l", "Length", 80, 66, 96), P("w", "Width", 55, 46, 66), P("t", "Thickness", 9, 7, 12)],
    parts: [
      add("sage silicone bumper", "box", ["l + 3", "w + 3", "t - 2"], { round: 12 }),
      add("graphite tag shell", "box", ["l", "w", "t"], { at: [0, 0, 1], round: 10 }),
      pocket("e-ink screen", "box", ["l - 22", "w - 24"], { top: "t + 1", depth: 1.4, at: [0, 3] }),
      add("coral strap loop", "torus", [16, 3.4], { at: [0, "w / 2 + 2", 1.5] }),
      pocket("status light", "cylinder", [3.5, 3.5], { top: "t + 1", depth: 1.2, at: ["l / 2 - 8", "-(w / 2) + 8"] }),
      add("graphite text line", "box", ["l - 40", 3, 2.2], { at: [0, "3 + 11", "t - 0.9"], round: 1 }),
      add("graphite text line", "box", ["l - 50", 3, 2.2], { at: [-5, 3, "t - 0.9"], round: 1 }),
      add("graphite text line", "box", ["l - 56", 3, 2.2], { at: [-8, "3 - 11", "t - 0.9"], round: 1 }),
      cut("microphone hole", "cylinder", [1.6, 1.6, 3], { at: ["-(l / 2) + 8", "-(w / 2) + 8", "t - 2"] }),
    ],
    notes: "Bagcast: print screen side up, no supports. The e-ink window is a recess here; the real tag has a 3-inch e-ink panel and an NFC reader behind it.",
  };
}

// ---------- Quillo: a pebble-sized crank toy that keeps a child's questions ----------

function quillo(o: { name: string; keep?: boolean }): ShapeProgram {
  return {
    params: [P("d", "Diameter", 75, 60, 90), P("h", "Height", 40, 30, 55), P("crank_r", "Crank length", 12, 8, 16)],
    parts: [
      add("sage pebble body", "cylinder", ["d", "d - 8", "h"]),
      add("face plate", "cylinder", ["d - 20", "d - 21", 1.8], { at: [0, 0, "h - 0.8"] }),
      pocket("speaker grille", "cylinder", [24, 24], { top: "h + 1", depth: 1.6 }),
      cut("question light", "torus", [36, 3], { at: [0, 0, "h - 0.6"] }),
      add("crank shaft", "cylinder", [6, 6, 16], { at: ["d / 2 - 6", 0, "h / 2"], rot: [0, 90, 0] }),
      cut("seam groove", "torus", ["d - 4", 1.4], { at: [0, 0, "h * 0.35"] }),
      add("rubber foot", "cylinder", ["d - 24", "d - 24", 2], { at: [0, 0, -1.6] }),
      add("brass crank arm", "box", [5, 7, "crank_r * 2"], { at: ["d / 2 + 8", 0, "h / 2 - crank_r"], round: 2 }),
      add("coral crank knob", "cylinder", [9, 9, 10], { at: ["d / 2 + 8", 0, "h / 2 + crank_r"], rot: [0, 90, 0] }),
      ...(o.keep ? [add("sun keep button", "cylinder", [12, 12, 1.6], { at: ["-(d / 2) + 14", 0, "h - 0.4"] })] : []),
    ],
    notes: `${o.name}: print on its base, no supports. The crank turns a small generator in the real toy; here it is fused.`,
  };
}

// ---------- Inklight: a desk lamp whose camera reads a child's drawings ----------

function inklight(): ShapeProgram {
  return {
    params: [P("base_d", "Base diameter", 150, 120, 170), P("stem_h", "Stem height", 190, 150, 205, 5), P("head_l", "Head length", 110, 90, 130)],
    parts: [
      add("bamboo weighted base", "cylinder", ["base_d", "base_d - 8", 22]),
      add("aluminium pole", "cylinder", [14, 12, "stem_h"], { at: [0, 0, 20] }),
      add("head shell", "box", ["head_l", 46, 30], { at: ["head_l / 2 - 22", 0, "stem_h - 10"], round: 20 }),
      cut("camera lens", "cylinder", [14, 14, 3], { at: ["head_l - 46", 0, "stem_h - 11"] }),
      cut("light ring", "torus", [27, 3], { at: ["head_l - 46", 0, "stem_h - 11"] }),
      pocket("speaker grille", "cylinder", [20, 20], { top: "stem_h + 20", depth: 1.6, at: ["head_l / 2 - 22", 0] }),
      add("aluminium hinge knuckle", "cylinder", [20, 20, 26], { at: [0, 13, "stem_h - 22"], rot: [90, 0, 0] }),
      cut("light line", "box", ["head_l - 44", 3, 2], { at: ["head_l / 2 - 8", 22.5, "stem_h + 4"] }),
      cut("light line", "box", ["head_l - 44", 3, 2], { at: ["head_l / 2 - 8", -22.5, "stem_h + 4"] }),
      add("coral power button", "cylinder", [12, 12, 1.8], { at: ["base_d / 2 - 16", 0, 21.4] }),
    ],
    notes: "Inklight: shown scaled to fit the print bed. Print the base down with the head supported, or print it in two parts and glue at the pole.",
  };
}

// ---------- Bobmark: a bookmark clip that listens to a child read ----------

function bobmark(): ShapeProgram {
  return {
    params: [P("l", "Length", 80, 60, 95), P("w", "Width", 30, 24, 36), P("gap", "Page gap", 2.5, 1.5, 4, 0.5)],
    parts: [
      add("mint bottom plate", "box", ["l", "w", 4], { round: 7 }),
      add("mint spine plate", "box", ["l", 6, "8 + gap"], { at: [0, "-(w / 2) + 3", 0], round: 2 }),
      add("mint top plate", "box", ["l", "w", 4], { at: [0, 0, "4 + gap"], round: 7 }),
      add("electronics pod", "box", ["l - 30", "w - 8", 11], { at: [0, 0, "8 + gap - 0.5"], round: 9 }),
      add("aluminium pole", "cylinder", [3, 3, 26], { at: ["l / 2 - 7", 0, "8 + gap - 0.5"] }),
      add("coral signal flag", "box", [16, 1.6, 11], { at: ["l / 2 + 1", 0, "8 + gap + 14"] }),
      pocket("status light", "cylinder", [3.5, 3.5], { top: "19 + gap - 0.5", depth: 1.2, at: ["-(l / 2) + 22", "w / 2 - 12"] }),
      cut("microphone hole", "cylinder", [1.8, 1.8, 3], { at: ["-(l / 2) + 24", "-(w / 2) + 12", "19 + gap - 2.5"] }),
    ],
    notes: "Bobmark: print on its back with the jaws open, no supports. The flag is on a micro servo in the real clip; here it is fixed up.",
  };
}

// ---------- Talkspan: a two-faced table translator, shaped like a bridge ----------

function talkspan(o: { name: string; keep?: boolean }): ShapeProgram {
  return {
    params: [P("l", "Length", 180, 140, 200), P("w", "Width", 70, 56, 84), P("h", "Height", 90, 80, 110), P("arch_d", "Arch width", 100, 70, 120)],
    parts: [
      add("clay bridge body", "box", ["l", "w", "h"], { round: 24 }),
      cut("arch opening", "cylinder", ["arch_d", "arch_d", "w + 8"], { at: [0, "(w + 8) / 2", 0], rot: [90, 0, 0] }),
      cut("speaker grille", "box", ["l * 0.5", 3, "h - arch_d / 2 - 22"], { at: [0, "w / 2 - 0.5", "arch_d / 2 + 8"] }),
      cut("speaker grille", "box", ["l * 0.5", 3, "h - arch_d / 2 - 22"], { at: [0, "-(w / 2) + 0.5", "arch_d / 2 + 8"] }),
      cut("light line", "box", ["l * 0.5", 3, 1.6], { at: [0, "w / 2 - 0.5", "h - 10"] }),
      cut("light line", "box", ["l * 0.5", 3, 1.6], { at: [0, "-(w / 2) + 0.5", "h - 10"] }),
      add("aluminium touch strip", "box", ["l * 0.36", 7, 1.4], { at: [0, 0, "h - 0.6"], round: 3.5 }),
      add("rubber foot", "box", ["(l - arch_d) / 2 - 14", "w - 16", 2], { at: ["(l + arch_d) / 4", 0, -1.6], round: 4 }),
      add("rubber foot", "box", ["(l - arch_d) / 2 - 14", "w - 16", 2], { at: ["-(l + arch_d) / 4", 0, -1.6], round: 4 }),
      ...(o.keep ? [add("sun keep button", "cylinder", [14, 14, 1.8], { at: ["l * 0.3", 0, "h - 0.6"] })] : []),
    ],
    notes: `${o.name}: print on its back, no supports. One face towards each speaker; a pair of microphone arrays sits behind each grille.`,
  };
}

// ---------- Stepline: a magnetic fridge panel for one instruction at a time ----------

function stepline(o: { name: string; due?: boolean }): ShapeProgram {
  return {
    params: [P("w", "Width", 90, 70, 110), P("l", "Height", 140, 110, 170), P("t", "Thickness", 14, 10, 18)],
    parts: [
      add("graphite panel shell", "box", ["w", "l", "t"], { round: 10 }),
      add("aluminium side band", "box", ["w + 0.6", "l + 0.6", 2], { at: [0, 0, "t / 2 - 1"], round: 10.3 }),
      pocket("e-ink screen", "box", ["w - 20", "l * 0.5"], { top: "t", depth: 1.6, at: [0, "l * 0.1"] }),
      add("graphite text line", "box", ["w - 36", 3.2, 2.4], { at: [-2, "l * 0.1 + 24", "t - 2.1"], round: 1 }),
      add("graphite text line", "box", ["w - 46", 3.2, 2.4], { at: [-7, "l * 0.1 + 12", "t - 2.1"], round: 1 }),
      add("graphite text line", "box", ["w - 40", 3.2, 2.4], { at: [-4, "l * 0.1", "t - 2.1"], round: 1 }),
      add("coral press plate", "cylinder", [40, 40, 1.8], { at: [0, "-(l / 2) + 24", "t - 0.6"] }),
      pocket("speaker grille", "box", ["w - 34", 12], { top: "t", depth: 1.6, at: [0, "l / 2 - 13"] }),
      ...(o.due ? [pocket("light line", "box", ["w - 34", 3], { top: "t", depth: 1.4, at: [0, "-(l / 2) + 50"] })] : []),
      add("rubber back pad", "box", ["w - 20", "l - 30", 1], { at: [0, 0, -0.7], round: 6 }),
    ],
    notes: `${o.name}: print screen side up, no supports. The real panel has a magnet sheet on the back and an e-ink strip.`,
  };
}

// ---------- Scenedial: a desk dial that sets the scene for a Mandarin chat ----------

function scenedial(): ShapeProgram {
  return {
    params: [P("d", "Diameter", 110, 90, 130), P("h", "Height", 34, 28, 42), P("ring_h", "Ring height", 14, 10, 18)],
    parts: [
      add("graphite dial base", "cylinder", ["d", "d - 4", "h - ring_h + 2"]),
      add("aluminium turning ring", "cylinder", ["d - 12", "d - 14", "ring_h"], { at: [0, 0, "h - ring_h - 1"] }),
      add("rubber foot", "cylinder", ["d - 36", "d - 36", 2], { at: [0, 0, -1.6] }),
      cut("knurl groove", "box", [2.4, 1.4, "ring_h - 3"], { at: ["(d - 13.5) / 2", 0, "h - ring_h + 0.5"], repeat: 24 }),
      cut("knurl groove", "box", [2.4, 1.4, "ring_h - 3"], { at: ["(d - 13.5) / 2 * 0.99144", "(d - 13.5) / 2 * 0.13053", "h - ring_h + 0.5"], rot: [0, 0, 7.5], repeat: 24 }),
      pocket("scene window", "box", [10, 7], { top: "h - 1", depth: 1.6, at: ["d / 2 - 13", 0], repeat: 8 }),
      pocket("speaker grille", "cylinder", ["d * 0.32", "d * 0.32"], { top: "h - 1", depth: 1.6 }),
      cut("light ring", "torus", ["d * 0.32 + 9", 2.6], { at: [0, 0, "h - 1.4"] }),
    ],
    notes: "Scenedial: print on its base, no supports. The ring turns on a rotary encoder in the real product; here it is fused.",
  };
}

/** The example's ideas, by name. Later versions of an idea (grown, merged, augmented) share a body with a change. */
export const PRODUCT_HAND: Record<string, () => ShapeProgram> = {
  "Doc Slip": () => docSlip({ name: "Doc Slip", clip: true, note: "Doc Slip: print flat, no supports. A card-thin recorder with one button, a light line and a pocket clip on the back." }),
  "Doc Slip Pair": () => docSlip({ name: "Doc Slip Pair", clip: true, note: "Doc Slip Pair: print flat, no supports. Same card; the second summary card is made in the app." }),
  "School Doc Slip": () => docSlip({ name: "School Doc Slip", clip: true, note: "School Doc Slip: print flat, no supports. The clip on the back takes a bag strap." }),
  "Readback Slip": () => docSlip({ name: "Readback Slip", speaker: true, note: "Readback Slip: print flat, no supports. The grille along the edge is the speaker that reads each instruction back." }),
  Holdfast: () => holdfast({ name: "Holdfast" }),
  "Holdfast Chime": () => holdfast({ name: "Holdfast Chime", chime: true }),
  Lockgate: lockgate,
  Switchyard: switchyard,
  Beadline: beadline,
  Bagcast: bagcast,
  Quillo: () => quillo({ name: "Quillo" }),
  "Quillo Duet": () => quillo({ name: "Quillo Duet", keep: true }),
  Inklight: inklight,
  Bobmark: bobmark,
  Talkspan: () => talkspan({ name: "Talkspan" }),
  "Talkspan Archive": () => talkspan({ name: "Talkspan Archive", keep: true }),
  Stepline: () => stepline({ name: "Stepline" }),
  Holdline: () => stepline({ name: "Holdline", due: true }),
  Scenedial: scenedial,
};
