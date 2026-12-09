// Scripted shape programs for DEMO MODE (Stage 4, Prototype). Hand-written, printable models for
// the ideas of the example brief (AI-native home devices), and a generator that turns any other
// idea into a device housing with the features its form text names (light ring, press plate,
// speaker grille, microphone holes, screen, card slot, magnet pocket, charging port).
// Every part has a plain name: the Prototype screen lists them and highlights each one on the model.
// Every program here is checked by tests/tank-cad.cjs and was built by the real CAD engine.
// Pure data and functions: safe in the browser, on the server and in tests.
import { printSize } from "../shape";
import type { Idea, ShapeKind, ShapeParam, ShapePart, ShapeProgram } from "../types";

type E = string | number;
interface Place {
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
const add = make("add");
const cut = make("cut");
const P = (key: string, label: string, value: number, min: number, max: number, step = 1): ShapeParam => ({ key, label, value, min, max, step });
const WALL = (value: number, min = 1.6, max = 4) => P("wall", "Wall thickness", value, min, max, 0.1);

// ---------- shared bodies ----------

/**
 * The table puck of the Echo Card family: press plate, light ring, card slot with a printed note
 * coming out of it, microphones, a seam where the two moulded halves meet, an open electronics bay.
 */
function puck(o: { readBack?: boolean; bagClip?: boolean; name: string }): ShapeProgram {
  const h = o.readBack ? 52 : 48;
  const slotZ = o.readBack ? "body_h * 0.62" : "body_h * 0.4";
  const parts: ShapePart[] = [
    add("puck body", "cylinder", ["body_d", "body_d - 4", "body_h"]),
    cut("electronics bay", "cylinder", ["body_d - 2 * wall", "body_d - 4 - 2 * wall", "body_h - 6"], { at: [0, 0, -1] }),
    cut("base seam", "torus", ["body_d - 1", 1.6], { at: [0, 0, 6] }),
    cut("light ring", "torus", ["plate_d + 8", 4], { at: [0, 0, "body_h - 2"] }),
    add("press plate", "cylinder", ["plate_d", "plate_d - 2", 3], { at: [0, 0, "body_h - 0.5"] }),
    cut("card slot", "box", ["slot_w", "body_d / 2", 3], { at: [0, "-(body_d / 2)", slotZ] }),
    add("printed note", "box", ["slot_w - 8", 24, 1.4], { at: [0, "-(body_d / 2) - 4", `${slotZ} - 0.2`] }),
    cut("microphone holes", "cylinder", [2.5, 2.5, 6], { at: ["(plate_d + body_d) / 4", 0, "body_h - 4"], repeat: 6 }),
  ];
  if (o.readBack) parts.push(cut("speaker slots", "box", [10, 3, "body_h * 0.3"], { at: ["body_d / 2 - 2", 0, 10], repeat: 10 }));
  if (o.bagClip)
    parts.push(
      add("bag clip, spine", "box", [40, 14, 6], { at: [0, "body_d / 2 + 1", "body_h - 12"] }),
      add("bag clip, tongue", "box", [40, 3, "body_h - 15"], { at: [0, "body_d / 2 + 6.5", 4] }),
    );
  return {
    params: [P("body_d", "Diameter", 90, 70, 120), P("body_h", "Height", h, 36, 70), P("plate_d", "Press plate diameter", 60, 40, 70), P("slot_w", "Card slot width", 58, 40, 64), WALL(2.5)],
    parts,
    notes: `${o.name}: print upright on its open base. The printed note sticks out of the side slot as in use; give it a small support or leave it off for a quick print. The bay underneath takes the circuit board, microphones and the thermal printer.`,
  };
}

/**
 * The fridge magnet of the Promise Knot family: a soft-edged base with a glowing ring, and on top
 * either a squeezable silicone pad with a two-loop knot on it, or (the bell) a brass bell dome.
 */
function knot(o: { bell?: boolean; speaker?: boolean; name: string }): ShapeProgram {
  const parts: ShapePart[] = [add("base", "cylinder", ["knot_d", "knot_d - 3", "base_h"]), cut("light ring", "torus", ["knot_d - 7", 4], { at: [0, 0, "base_h - 3"] })];
  if (o.bell)
    parts.push(
      add("bell dome", "sphere", ["bell_d"], { at: [0, 0, "base_h - bell_d * 0.3"] }),
      add("knot loop", "torus", ["bell_d + 4", "loop_t * 0.45"], { at: [0, 0, "base_h - 1"] }),
      cut("sound slots", "box", ["bell_d + 2", 3, 5], { at: [0, 0, "base_h + bell_d * 0.45"], repeat: 3 }),
    );
  else
    parts.push(
      add("squeeze pad", "cylinder", ["knot_d - 14", "knot_d - 20", 9], { at: [0, 0, "base_h - 0.5"] }),
      add("knot loop", "torus", ["knot_d * 0.3", "loop_t * 0.4"], { at: ["-(knot_d * 0.08)", 0, "base_h + 8"] }),
      add("crossing loop", "torus", ["knot_d * 0.3", "loop_t * 0.4"], { at: ["knot_d * 0.08", 0, "base_h + 8"] }),
    );
  if (o.speaker) parts.push(cut("speaker holes", "cylinder", [3, 3, 10], { at: [0, "-(knot_d / 2) + 4", "base_h * 0.45"], rot: [90, 0, 0], repeat: 12 }));
  parts.push(cut("magnet pocket", "cylinder", ["magnet_d", "magnet_d", 4], { at: [0, 0, -1] }), cut("charging port", "box", [10, 12, 5], { at: [0, "knot_d / 2", 1.5] }));
  return {
    params: [P("knot_d", "Diameter", 70, 56, 90), P("base_h", "Base height", 12, 10, 16), P("loop_t", "Knot thickness", 14, 10, 18), P("magnet_d", "Magnet pocket", 30, 20, 40), ...(o.bell ? [P("bell_d", "Bell dome", 30, 24, 36)] : [])],
    parts,
    notes: `${o.name}: print with the flat base on the bed, no supports. The magnet presses into the pocket underneath; ${o.bell ? "the bell dome is printed solid for a show model" : "print the squeeze pad in TPU for a real one (here it is fused, as a show model)"}.`,
  };
}

// ---------- the example's ideas ----------

const HAND: Record<string, () => ShapeProgram> = {
  // AI voice notes and memory
  "Echo Card": () => puck({ name: "Echo Card" }),
  "Read-Back Puck": () => puck({ name: "Read-Back Puck", readBack: true }),
  "School Echo Card": () => puck({ name: "School Echo Card", bagClip: true }),
  "Promise Knot": () => knot({ name: "Promise Knot" }),
  "Promise Bell": () => knot({ name: "Promise Bell", bell: true }),
  "Relay Knot": () => knot({ name: "Relay Knot", speaker: true }),
  "Handover Bowl": () => ({
    params: [P("bowl_d", "Rim diameter", 180, 140, 200), P("base_d", "Base diameter", 120, 90, 150), P("bowl_h", "Height", 60, 40, 80), WALL(3, 2, 5)],
    parts: [
      add("bowl", "cylinder", ["base_d", "bowl_d", "bowl_h"]),
      cut("key space", "cylinder", ["base_d - 2 * wall", "bowl_d - 2 * wall", "bowl_h"], { at: [0, 0, 8] }),
      add("pressable rim", "torus", ["bowl_d - 4", 8], { at: [0, 0, "bowl_h - 4"] }),
      cut("key-tag reader recess", "cylinder", ["base_d * 0.6", "base_d * 0.6", 4], { at: [0, 0, -1] }),
      cut("speaker slots", "box", [20, 4, "bowl_h * 0.3"], { at: ["(base_d + bowl_d) / 4 - 3", 0, "bowl_h * 0.35"], repeat: 12 }),
    ],
    notes: "Handover Bowl: print upright, no supports. The reader coil sits in the recess under the floor, so the key tags are read through 8 mm of plastic.",
  }),

  // AI family organisers
  "Turntable Planner": () => ({
    params: [P("top_d", "Turning top diameter", 200, 160, 210), P("base_d", "Base diameter", 146, 110, 160), P("base_h", "Base height", 26, 18, 36), P("top_t", "Top thickness", 10, 6, 14)],
    parts: [
      add("base", "cylinder", ["base_d", "base_d - 6", "base_h"]),
      cut("electronics bay", "cylinder", ["base_d - 8", "base_d - 14", "base_h - 6"], { at: [0, 0, -1] }),
      add("bearing ring", "torus", ["base_d - 16", 6], { at: [0, 0, "base_h - 3"] }),
      add("turning top", "cylinder", ["top_d", "top_d", "top_t"], { at: [0, 0, "base_h + 1"] }),
      add("light ring", "torus", ["top_d - 8", 4], { at: [0, 0, "base_h + top_t - 1"] }),
      add("centre button", "cylinder", [44, 42, 3], { at: [0, 0, "base_h + top_t + 0.5"] }),
      cut("microphone holes", "cylinder", [3, 3, 12], { at: [0, "-(base_d / 2) + 6", "base_h / 2"], rot: [90, 0, 0], repeat: 6 }),
    ],
    notes: "Turntable Planner: shown at two thirds of its 300 mm size so it fits the printer, with the top fused to the base for a show model. Print upright; the overhanging top needs supports.",
  }),
  "Chore Abacus": () => ({
    params: [P("rail_l", "Rail length", 210, 150, 215), P("bead_d", "Bead diameter", 22, 16, 26), P("pod_h", "Pod height", 50, 36, 60)],
    parts: [
      add("rail", "box", ["rail_l", 40, 18], { round: 6 }),
      cut("bead slot", "box", ["rail_l - 80", 8, 12], { at: [-35, 0, 8] }),
      add("electronics pod", "box", [60, 40, "pod_h"], { at: ["rail_l / 2 - 30", 0, 0], round: 8 }),
      cut("name windows", "box", [30, 4, 8], { at: ["-(rail_l * 0.18)", -20, 5], repeat: 2 }),
      add("bead, first chore", "sphere", ["bead_d"], { at: ["-(rail_l / 2) + 30", 0, "16 - bead_d / 2"] }),
      add("bead, second chore", "sphere", ["bead_d"], { at: ["-(rail_l / 2) + 58", 0, "16 - bead_d / 2"] }),
      add("bead, done", "sphere", ["bead_d"], { at: ["rail_l / 2 - 95", 0, "16 - bead_d / 2"] }),
      cut("speaker grille", "box", [44, 6, 3], { at: ["rail_l / 2 - 30", -20, "pod_h - 12"] }),
    ],
    notes: "Chore Abacus: shown at 210 mm of its 300 mm length. Print flat, no supports; the beads are fused in place for a show model (the real ones ride on carriers).",
  }),
  "Tomorrow Tag Hook": () => ({
    params: [P("plate_w", "Back plate width", 90, 70, 110), P("plate_h", "Back plate height", 120, 90, 150), P("hook_l", "Hook reach", 50, 30, 60), P("window_h", "E-ink window height", 40, 30, 50)],
    parts: [
      add("back plate", "box", ["plate_w", 14, "plate_h"], { round: 8 }),
      cut("e-ink window", "box", ["plate_w - 20", 4, "window_h"], { at: [0, -7, 12] }),
      add("hook arm", "box", [16, "hook_l", 10], { at: [0, "-7 - hook_l / 2 + 1", "plate_h * 0.5"] }),
      add("hook tip", "box", [16, 8, 24], { at: [0, "-7 - hook_l + 4", "plate_h * 0.5"] }),
      add("vane pivot", "cylinder", [8, 8, 8], { at: [0, 0, "plate_h - 1"] }),
      add("vane", "cylinder", [34, 34, 3], { at: [0, 1.5, "plate_h + 15"], rot: [90, 0, 0], sides: 3 }),
      cut("screw holes", "cylinder", [5, 5, 20], { at: ["plate_w / 2 - 14", 10, "plate_h - 25"], rot: [90, 0, 0], repeat: 2 }),
    ],
    notes: "Tomorrow Tag Hook: print standing on the bottom edge of the back plate; the hook arm needs a small support. The e-ink tag sits in the window under the hook.",
  }),

  // AI for children's learning and play
  "Wonder Jar": () => ({
    params: [P("jar_d", "Jar diameter", 100, 80, 120), P("jar_h", "Jar height", 150, 100, 170), P("key_l", "Winding key reach", 20, 14, 30)],
    parts: [
      add("speaker base", "cylinder", ["jar_d + 4", "jar_d + 4", 30]),
      add("jar", "cylinder", ["jar_d", "jar_d", "jar_h"], { at: [0, 0, 29.5] }),
      add("lid", "cylinder", ["jar_d + 4", "jar_d - 2", 20], { at: [0, 0, "29 + jar_h"] }),
      add("lid knob", "sphere", [28], { at: [0, 0, "41 + jar_h"] }),
      cut("microphone holes", "cylinder", [3, 3, 6], { at: ["jar_d / 4", 0, "jar_h + 45"], repeat: 6 }),
      cut("speaker slots", "box", [12, 6, 14], { at: ["jar_d / 2 + 2", 0, 8], repeat: 12 }),
      add("winding key shaft", "cylinder", [10, 10, "key_l"], { at: ["jar_d / 2", 0, 15], rot: [0, 90, 0] }),
      add("winding key bow", "box", [6, 30, 20], { at: ["jar_d / 2 + key_l", 0, 5] }),
    ],
    notes: "Wonder Jar: print upright. Print the jar section in clear PETG (or the whole model in one colour as a show model). The key and lid need no supports.",
  }),
  "Story Loom": () => ({
    params: [P("loom_l", "Base length", 210, 160, 215), P("loom_w", "Base width", 80, 60, 90), P("peg_h", "Peg height", 45, 30, 60)],
    parts: [
      add("loom base", "box", ["loom_l", "loom_w", 40], { round: 10 }),
      cut("peg holes, centre pair", "cylinder", [20, 20, 16], { at: ["(loom_l - 20) / 12", 0, 25], repeat: 2 }),
      cut("peg holes, middle pair", "cylinder", [20, 20, 16], { at: ["(loom_l - 20) / 4", 0, 25], repeat: 2 }),
      cut("peg holes, end pair", "cylinder", [20, 20, 16], { at: ["(loom_l - 20) * 5 / 12", 0, 25], repeat: 2 }),
      add("peg, dragon", "cylinder", [19.6, 12, "peg_h"], { at: ["-((loom_l - 20) * 5 / 12)", 0, 24] }),
      add("peg, grandmother", "cylinder", [19.6, 16, "peg_h"], { at: ["-((loom_l - 20) / 12)", 0, 24] }),
      add("peg, robot", "cylinder", [19.6, 19.6, "peg_h"], { at: ["(loom_l - 20) / 4", 0, 24], sides: 6 }),
      add("pull lever", "box", [8, 10, 55], { at: ["loom_l / 2 - 14", 0, 39], rot: [0, 15, 0] }),
      cut("speaker grille", "box", [70, 4, 6], { at: [0, "-(loom_w / 2)", 14], repeat: 2 }),
    ],
    notes: "Story Loom: print the base flat; three pegs are fused into their holes for a show model (print loose pegs separately to play with it). The lever leans 15 degrees and needs no supports.",
  }),
  "Reading Float": () => ({
    params: [P("clip_l", "Clip length", 80, 60, 100), P("pod_l", "Pod length", 50, 36, 60), P("flag_h", "Flag pole height", 30, 20, 40)],
    parts: [
      add("page clip", "box", ["clip_l", 30, 25], { round: 4 }),
      cut("page jaw", "box", ["clip_l + 2", 28, 19], { at: [0, 2, 3] }),
      add("electronics pod", "box", ["pod_l", 25, 15], { at: ["-(clip_l - pod_l) / 2", -2, 24.5], round: 5 }),
      add("flag pole", "cylinder", [4, 4, "flag_h"], { at: ["clip_l / 2 - 8", -8, 24.5] }),
      add("flag", "cylinder", [22, 22, 2], { at: ["clip_l / 2 - 3", -7, "15.5 + flag_h"], rot: [90, 0, 0], sides: 3 }),
      cut("microphone hole", "cylinder", [2.5, 2.5, 4], { at: ["-(clip_l - pod_l) / 2 + 10", -2, 36.5] }),
    ],
    notes: "Reading Float: print on the closed side of the clip (the spine down) so the jaw needs no supports. In the real one the flag swings on a micro servo.",
  }),

  // AI translation and languages
  "Dialect Bridge": () => ({
    params: [P("br_l", "Length", 180, 140, 210), P("br_h", "Height", 90, 70, 110), P("arch_w", "Arch width", 100, 70, 120), P("arch_h", "Arch height", 40, 25, 55)],
    parts: [
      add("bridge body", "box", ["br_l", 70, "br_h"], { round: 12 }),
      cut("arch", "cylinder", ["arch_w", "arch_w", 72], { at: [0, 36, "arch_h - arch_w / 2"], rot: [90, 0, 0] }),
      cut("speaker grille, outer ring", "torus", [44, 3], { at: ["br_l / 2 - 2.5", 0, "br_h * 0.55"], rot: [0, 90, 0], repeat: 2 }),
      cut("speaker grille, inner ring", "torus", [24, 3], { at: ["br_l / 2 - 2.5", 0, "br_h * 0.55"], rot: [0, 90, 0], repeat: 2 }),
      cut("speaker centre", "cylinder", [8, 8, 6], { at: ["br_l / 2 - 4", 0, "br_h * 0.55"], rot: [0, 90, 0], repeat: 2 }),
      cut("light strip, each face", "box", [4, 50, 6], { at: ["br_l / 2", 0, "br_h - 16"], repeat: 2 }),
      cut("microphone holes", "cylinder", [3, 3, 6], { at: [30, 0, "br_h - 4"], repeat: 2 }),
    ],
    notes: "Dialect Bridge: print standing on its two feet; the arch is a full curve and needs no supports. One speaker face points at each person.",
  }),
  "Kitchen Relay": () => ({
    params: [P("tower_w", "Tower width", 80, 60, 100), P("tower_h", "Tower height", 200, 150, 240), P("plate_d", "Press plate diameter", 50, 36, 60)],
    parts: [
      add("tower", "box", ["tower_w", "tower_w", "tower_h"], { round: 12 }),
      add("press plate", "cylinder", ["plate_d", "plate_d - 2", 4], { at: [0, 0, "tower_h - 0.5"] }),
      cut("press plate ring", "torus", ["plate_d + 8", 3], { at: [0, 0, "tower_h - 1.5"] }),
      cut("speaker slots", "box", [40, 6, 5], { at: [0, "-(tower_w / 2)", 14], repeat: 4 }),
      cut("light window, step 1", "box", [20, 4, 8], { at: [0, "-(tower_w / 2)", "tower_h * 0.8"], repeat: 2 }),
      cut("light window, step 2", "box", [20, 4, 8], { at: [0, "-(tower_w / 2)", "tower_h * 0.68"], repeat: 2 }),
      cut("light window, step 3", "box", [20, 4, 8], { at: [0, "-(tower_w / 2)", "tower_h * 0.56"], repeat: 2 }),
      cut("light window, step 4", "box", [20, 4, 8], { at: [0, "-(tower_w / 2)", "tower_h * 0.44"], repeat: 2 }),
    ],
    notes: "Kitchen Relay: print upright, no supports. Each light window lights up as a step of the day's instructions is played.",
  }),
  "Mandarin Dial": () => ({
    params: [P("dial_d", "Diameter", 120, 90, 150), P("dial_h", "Height", 50, 36, 64), P("ring_w", "Turning ring width", 15, 10, 20)],
    parts: [
      add("base", "cylinder", ["dial_d", "dial_d - 4", "dial_h - 12"]),
      add("turning ring", "cylinder", ["dial_d", "dial_d", 12], { at: [0, 0, "dial_h - 12.5"] }),
      cut("centre recess", "cylinder", ["dial_d - 2 * ring_w", "dial_d - 2 * ring_w", 7], { at: [0, 0, "dial_h - 6"] }),
      cut("scene windows", "box", [8, 16, 3], { at: ["dial_d / 2 - ring_w / 2", 0, "dial_h - 2"], repeat: 8 }),
      cut("grip notches", "box", [4, 4, 12], { at: ["dial_d / 2", 0, "dial_h - 12.5"], repeat: 24 }),
      cut("speaker holes", "cylinder", [5, 5, 6], { at: [12, 0, "dial_h - 10"], repeat: 6 }),
      cut("speaker centre", "cylinder", [6, 6, 6], { at: [0, 0, "dial_h - 10"] }),
      cut("charging port", "box", [10, 10, 5], { at: [0, "-(dial_d / 2) + 2", 6] }),
    ],
    notes: "Mandarin Dial: print upright, no supports. The ring is fused for a show model; the real one turns on a rotary encoder.",
  }),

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
  const fit = scale < 1 ? ` Shown at ${Math.round(scale * 100)}% of full size so it fits the printer.` : "";
  const parts: ShapePart[] = [];
  let params: ShapeParam[];

  if (round) {
    const d = Math.max(36, Math.round((l + w) / 2));
    params = [range("body_d", "Diameter", d, 30), range("body_h", "Height", height, 12, 190), P("top_d", "Button diameter", Math.round(d * 0.4), Math.max(8, Math.round(d * 0.2)), Math.round(d * 0.5))];
    parts.push(add("housing", "cylinder", ["body_d", "body_d * 0.96", "body_h"]));
    if (!thin) parts.push(cut("base seam", "torus", ["body_d - 1", 1.6], { at: [0, 0, "body_h * 0.16"] }));
    if (has.has("light")) parts.push(cut("light ring", "torus", ["body_d * 0.96 - 4", 4], { at: [0, 0, "body_h - 2"] }));
    if (has.has("button") && !has.has("screen")) parts.push(add("press button", "cylinder", ["top_d", "top_d - 2", 3], { at: [0, 0, "body_h - 0.5"] }));
    if (has.has("screen")) parts.push(cut("screen", "box", ["body_d * 0.5", "body_d * 0.36", 3], { at: [0, 0, "body_h - 2"] }));
    if (has.has("mic")) parts.push(cut("microphone holes", "cylinder", [2.5, 2.5, thin ? 3 : 5], { at: ["body_d * 0.33", 0, thin ? "body_h - 2" : "body_h - 4"], repeat: 4 }));
    if (has.has("speaker") && !thin) parts.push(cut("speaker slots", "box", [10, 3, "body_h * 0.35"], { at: ["body_d * 0.48 - 2", 0, "body_h * 0.15"], repeat: 8 }));
    if (has.has("slot") && !thin) parts.push(cut("side slot", "box", ["body_d * 0.6", "body_d * 0.3", 3], { at: [0, "body_d * 0.5", "body_h * 0.5"] }));
    if (has.has("magnet")) parts.push(cut("magnet pocket", "cylinder", ["body_d * 0.4", "body_d * 0.4", 3], { at: [0, 0, -1] }));
    if (has.has("port") && !thin) parts.push(cut("charging port", "box", [10, 12, 5], { at: [0, "-(body_d * 0.48)", 1.5] }));
  } else {
    params = [range("length", "Length", Math.max(40, l), 30), range("width", "Width", Math.max(30, w), 24), range("height", "Height", height, 12, 190)];
    parts.push(add("housing", "box", ["length", "width", "height"], { round: "min(length, width) * 0.15" }));
    if (has.has("light")) parts.push(cut("light strip", "box", ["length * 0.6", 3, 3], { at: [0, "-(width / 2) + 1", thin ? "height * 0.4" : "height - 6"] }));
    if (has.has("screen")) parts.push(cut("screen", "box", ["length * 0.45", "width * 0.6", 3], { at: ["-(length * 0.15)", 0, "height - 2"] }));
    if (has.has("button")) parts.push(add("press button", "cylinder", ["min(length, width) * 0.3", "min(length, width) * 0.28", 3], { at: [has.has("screen") ? "length * 0.3" : 0, 0, "height - 0.5"] }));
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
