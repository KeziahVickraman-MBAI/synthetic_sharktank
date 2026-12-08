// Scripted shape programs for DEMO MODE (Stage 5). Hand-written, printable models for the ideas
// of the example brief, and a small generator that picks a familiar form (pot, tray, saucer,
// bowl, rail, stand, ring) for any other idea from its name, form text and rough size.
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

// The flat cut under a round keel: how far up the sphere (or cylinder) a flat of this width sits.
const flatDrop = (d: string, flat: string) => `${d} / 2 - sqrt(${d} * ${d} / 4 - ${flat} * ${flat} / 4) + 1`;

const HAND: Record<string, () => ShapeProgram> = {
  // ---------- the three seeds ----------
  "Tilt Keel Pot": () => ({
    params: [P("body_d", "Body diameter", 120, 100, 140), P("rim_h", "Rim height above the keel", 115, 95, 135), WALL(3, 2, 5), P("flat_d", "Resting flat", 40, 30, 50), P("chamber_d", "Water funnel diameter", 40, 30, 50)],
    parts: [
      add("round keel", "sphere", ["body_d"]),
      add("upper wall", "cylinder", ["body_d", "body_d", "rim_h - body_d / 2"], { at: [0, 0, "body_d / 2"] }),
      cut("soil space, upper", "cylinder", ["body_d - 2 * wall", "body_d - 2 * wall", "body_d"], { at: [0, 0, "body_d / 2 - 1"] }),
      cut("soil space, lower", "cylinder", ["body_d * 0.8 - 2 * wall - 4", "body_d - 2 * wall", "body_d * 0.3"], { at: [0, 0, "body_d * 0.2"] }),
      cut("ballast pocket", "cylinder", ["body_d * 0.42", "body_d * 0.42", "body_d * 0.1 + 1"], { at: [0, 0, "body_d * 0.1"] }),
      add("off-centre water funnel", "cylinder", [4, "chamber_d", "rim_h - body_d * 0.2 + 1"], { at: ["body_d / 2 - wall / 2 - chamber_d / 2", 0, "body_d * 0.2 - 1"] }),
      cut("funnel bore", "cylinder", [1, "chamber_d - 4", "rim_h - body_d * 0.2 + 1"], { at: ["body_d / 2 - wall / 2 - chamber_d / 2", 0, "body_d * 0.2 + 2"] }),
      cut("resting flat", "box", ["body_d", "body_d", flatDrop("body_d", "flat_d")], { at: [0, 0, -1] }),
    ],
    notes: "Print upright on the resting flat. The round keel overhangs a little near the bed: a brim helps. No supports needed.",
  }),
  "Barnacle Pods": () => ({
    params: [P("dome_d", "Dome diameter", 110, 90, 140), WALL(2.5), P("plate_t", "Back plate thickness", 3, 2, 5, 0.5), P("open_w", "Planting opening width", 70, 50, 80), P("lip", "Drip lip length", 12, 8, 20)],
    parts: [
      add("dome", "sphere", ["dome_d"], { at: [0, 0, "-dome_d / 2"] }),
      cut("hollow", "sphere", ["dome_d - 2 * wall"], { at: [0, 0, "wall - dome_d / 2"] }),
      add("flat back plate", "cylinder", ["dome_d - 1", "dome_d - 1", "plate_t"]),
      add("drip lip", "box", [14, "lip + 4", "plate_t"], { at: [0, "-dome_d / 2 - lip / 2 + 2", 0], round: 5 }),
      cut("everything behind the back plate", "box", ["dome_d + 60", "dome_d + 60", "dome_d"], { at: [0, 0, "-dome_d"] }),
      cut("planting opening", "box", ["dome_d + 2", "dome_d", "dome_d"], { at: [0, "sqrt(dome_d * dome_d / 4 - open_w * open_w / 4) + dome_d / 2", "plate_t"] }),
      cut("hole for the suction cup stud", "cylinder", [12, 12, "plate_t + 2"], { at: [0, 0, -1] }),
      cut("drain to the drip lip", "cylinder", [5, 5, "wall + 8"], { at: [0, "wall + 4 - dome_d / 2", "plate_t + 2.5"], rot: [90, 0, 0] }),
    ],
    notes: "Print with the flat back on the bed, dome up. The inside of the dome closes like an arch and needs no supports.",
  }),
  "Semaphore Pot": () => ({
    params: [P("pot_d", "Pot diameter", 110, 90, 130), P("pot_h", "Pot height", 130, 100, 160), WALL(2.5), P("reservoir_h", "Reservoir height", 40, 25, 60), P("arm_l", "Signal arm length", 60, 40, 80)],
    parts: [
      add("pot", "cylinder", ["pot_d", "pot_d", "pot_h"]),
      add("float tube", "cylinder", [22, 22, "pot_h"], { at: ["pot_d / 2 + 11.5 - wall", 0, 0] }),
      add("signal post", "box", [6, 14, "pot_h + 20"], { at: ["pot_d / 2 + 23.5 - wall", 0, 0], round: 2 }),
      add("signal arm, raised", "box", [12, 3, "arm_l"], { at: ["pot_d / 2 + 23.5 - wall", 0, "pot_h + 8"], rot: [0, 40, 0] }),
      cut("soil space", "cylinder", ["pot_d - 2 * wall", "pot_d - 2 * wall", "pot_h"], { at: [0, 0, "reservoir_h"] }),
      cut("reservoir", "cylinder", ["pot_d - 2 * wall - 12", "pot_d - 2 * wall - 12", "reservoir_h - 2"], { at: [0, 0, 3] }),
      cut("float tube bore", "cylinder", ["22 - 2 * wall", "22 - 2 * wall", "pot_h"], { at: ["pot_d / 2 + 11.5 - wall", 0, 3] }),
      cut("port from reservoir to float tube", "cylinder", [8, 8, "wall + 12"], { at: ["pot_d / 2 - wall - 8", 0, 9], rot: [0, 90, 0] }),
    ],
    notes: "Print upright. The signal arm leans at 50 degrees from flat, so it prints without supports. The step inside holds the soil basket above the reservoir.",
  }),

  // ---------- the baseline ----------
  "Self-Watering Herb Pot": () => ({
    params: [P("pot_d", "Pot diameter", 110, 80, 140), P("pot_h", "Pot height", 120, 90, 160), WALL(2.4), P("reservoir_h", "Water tank height", 40, 25, 60)],
    parts: [
      add("pot", "cylinder", ["pot_d", "pot_d", "pot_h"]),
      add("rim", "cylinder", ["pot_d", "pot_d + 4", 6], { at: [0, 0, "pot_h - 6"] }),
      cut("soil space", "cylinder", ["pot_d - 2 * wall", "pot_d - 2 * wall", "pot_h"], { at: [0, 0, "reservoir_h"] }),
      cut("water tank", "cylinder", ["pot_d - 2 * wall - 10", "pot_d - 2 * wall - 10", "reservoir_h - 2"], { at: [0, 0, 3] }),
      cut("overflow slot", "box", ["wall + 10", 12, 4], { at: ["pot_d / 2 - wall / 2 - 3", 0, "reservoir_h - 8"] }),
    ],
    notes: "Print upright, no supports. The step inside holds the inner pot above the water tank.",
  }),
  "SillGrow Self-Watering Pot": () => ({
    params: [P("pot_d", "Outer diameter", 110, 95, 125), P("pot_h", "Outer height", 130, 120, 160), WALL(2, 1.6, 3.2), P("depth", "Inner pot depth", 80, 60, 80)],
    parts: [
      add("outer reservoir", "cylinder", ["pot_d", "pot_d", "pot_h"]),
      cut("reservoir space", "cylinder", ["pot_d - 2 * wall", "pot_d - 2 * wall", "pot_h"], { at: [0, 0, 3] }),
      add("wick column", "cylinder", [16, 16, "pot_h - depth - pot_d * 0.36 + 9.6"], { at: [0, 0, 2] }),
      add("inner pot base", "cylinder", [16, "pot_d * 0.6", "pot_d * 0.36 - 9.6"], { at: [0, 0, "pot_h - depth - pot_d * 0.36 + 9.6"] }),
      add("inner pot", "cylinder", ["pot_d * 0.6", "pot_d - 2 * wall - 14", "depth + 1"], { at: [0, 0, "pot_h - depth - 1"] }),
      cut("inner pot space", "cylinder", ["pot_d * 0.6 - 2 * wall - 2", "pot_d - 4 * wall - 14", "depth"], { at: [0, 0, "pot_h - depth + 2"] }),
      cut("wick hole", "cylinder", [10, 10, "pot_h"], { at: [0, 0, 6] }),
      cut("water level window", "box", ["wall + 6", 6, "pot_h * 0.25"], { at: ["pot_d / 2 - wall / 2", 0, 10] }),
    ],
    notes: "Print upright. The inner pot grows from the wick column like a goblet (50 degree cone), so it needs no supports.",
  }),

  // ---------- the other platform ideas ----------
  "Rain Chain Tower": () => ({
    params: [P("top_d", "Cup top diameter", 90, 70, 110), P("bottom_d", "Cup bottom diameter", 60, 40, 80), P("cup_h", "Cup height", 70, 50, 90), WALL(2, 1.6, 3), P("notch_w", "Spout notch width", 10, 8, 16)],
    parts: [
      add("cup", "cylinder", ["bottom_d", "top_d", "cup_h"]),
      add("flared rim", "cylinder", ["top_d - 3", "top_d + 4", 8], { at: [0, 0, "cup_h - 8"] }),
      cut("inside", "cylinder", ["bottom_d - 2 * wall", "top_d - 2 * wall", "cup_h"], { at: [0, 0, 3] }),
      cut("spout notch", "box", ["wall + 14", "notch_w", 9], { at: ["top_d / 2", 0, "cup_h - 8"] }),
      cut("hanging holes", "cylinder", [6, 6, "top_d + 20"], { at: [0, "top_d / 2 + 10", "cup_h - 10"], rot: [90, 0, 0] }),
    ],
    notes: "One cup of the chain: print five. Upright, no supports. Link the cups through the two side holes.",
  }),
  "Sundial Saucer": () => ({
    params: [P("saucer_d", "Saucer diameter", 150, 130, 190), P("base_t", "Base thickness", 8, 4, 12, 0.5), P("rim_h", "Rim height", 4, 2, 8, 0.5), P("fin_l", "Fin length", 60, 40, 70)],
    parts: [
      add("saucer", "cylinder", ["saucer_d", "saucer_d", "base_t + rim_h"]),
      cut("inside the rim", "cylinder", ["saucer_d - 8", "saucer_d - 8", "rim_h + 1"], { at: [0, 0, "base_t"] }),
      cut("pot seat", "cylinder", ["saucer_d * 0.7", "saucer_d * 0.7", 3], { at: [0, 0, "base_t - 2"] }),
      cut("engraved hour arc", "torus", ["saucer_d * 0.85 - 4", 1.6], { at: [0, 0, "base_t - 0.8"] }),
      cut("hour marks", "box", ["saucer_d * 0.15 - 8", 1.6, 2], { at: ["saucer_d * 0.425 - 2", 0, "base_t - 1"], repeat: 12 }),
      add("shadow fin", "cylinder", ["fin_l * 1.1547", "fin_l * 1.1547", 4], { at: [0, "4 - saucer_d * 0.425", "base_t + fin_l * 0.2887 - 1"], rot: [90, -90, 0], sides: 3 }),
    ],
    notes: "Print flat, fin up, no supports. The fin is a triangle, so every layer rests on the one below.",
  }),
  "Herb Abacus": () => ({
    params: [P("rail_l", "Rail length", 200, 120, 200), P("pot_d", "Pot diameter", 90, 60, 110), P("pot_h", "Pot height", 95, 60, 120), WALL(2, 1.6, 3)],
    parts: [
      add("rail", "box", ["rail_l", 30, 12], { round: 3 }),
      cut("slide channel", "box", ["rail_l + 2", 22, 9], { at: [0, 0, 4] }),
      cut("day notches, inner pair", "box", [6, 34, 5], { at: [25, 0, 8], repeat: 2 }),
      cut("day notches, outer pair", "box", [6, 34, 5], { at: [75, 0, 8], repeat: 2 }),
      add("slide foot", "box", [28, 24, 9.5], { at: [-25, 0, 3] }),
      add("pot base", "cylinder", [26, "pot_d", "(pot_d - 26) * 0.6"], { at: [-25, 0, 12] }),
      add("pot wall", "cylinder", ["pot_d", "pot_d", "pot_h - (pot_d - 26) * 0.6"], { at: [-25, 0, "12 + (pot_d - 26) * 0.6"] }),
      cut("pot space, lower", "cylinder", [8, "pot_d - 2 * wall", "(pot_d - 26) * 0.6 - 3"], { at: [-25, 0, 15] }),
      cut("pot space, upper", "cylinder", ["pot_d - 2 * wall", "pot_d - 2 * wall", "pot_h"], { at: [-25, 0, "11.5 + (pot_d - 26) * 0.6"] }),
    ],
    notes: "Half of the 400 mm rail with one pot, fused in place to show the idea. Print upright, no supports: the pot widens like an abacus bead at 50 degrees.",
  }),
  "Sun Sail Pot": () => ({
    params: [P("top_d", "Pot top diameter", 110, 90, 130), P("bottom_d", "Pot bottom diameter", 85, 65, 105), P("pot_h", "Pot height", 100, 80, 110), WALL(2, 1.6, 3), P("sail", "Sail edge length", 80, 55, 85)],
    parts: [
      add("pot", "cylinder", ["bottom_d", "top_d", "pot_h"]),
      add("mast", "cylinder", [8, 8, "pot_h + sail * 1.4142 + 18"], { at: ["top_d / 2 + 2", 0, 0] }),
      add("mast socket", "cylinder", [9, 16, 10], { at: ["top_d / 2 + 2", 0, "pot_h - 12"] }),
      add("sail", "box", ["sail", 2, "sail"], { at: ["top_d / 2 + 2 + sail * 0.3536", 0, "pot_h + 12 + sail * 0.3536"], rot: [0, -45, 0] }),
      cut("soil space", "cylinder", ["bottom_d - 2 * wall", "top_d - 2 * wall", "pot_h - 2"], { at: [0, 0, 3] }),
    ],
    notes: "Print upright with a brim: the mast is tall and thin. The sail is hung as a diamond so its lower edges rise at 45 degrees and need no supports.",
  }),
  "Origami Sleeve": () => ({
    params: [P("top_d", "Top width, corner to corner", 135, 100, 170), P("base_d", "Base width, corner to corner", 103, 70, 140), P("cup_h", "Height", 120, 80, 160), WALL(1.6, 1.2, 3)],
    parts: [
      add("folded wall, first octagon", "cylinder", ["base_d", "top_d", "cup_h"], { sides: 8 }),
      add("folded wall, second octagon", "cylinder", ["base_d", "top_d", "cup_h"], { sides: 8, rot: [0, 0, 22.5] }),
      cut("inside, first octagon", "cylinder", ["base_d - 2.165 * wall", "top_d - 2.165 * wall", "cup_h"], { sides: 8, at: [0, 0, 2] }),
      cut("inside, second octagon", "cylinder", ["base_d - 2.165 * wall", "top_d - 2.165 * wall", "cup_h"], { sides: 8, at: [0, 0, 2], rot: [0, 0, 22.5] }),
    ],
    notes: "Two eight-sided cups turned against each other make sixteen pleats. Print upright, no supports; use a 0.4 mm nozzle for the thin wall.",
  }),
  "Honeycomb Sill": () => ({
    params: [P("cell_d", "Cell width, corner to corner", 110, 80, 150), P("cell_h", "Cell height", 100, 60, 140), WALL(2.5), P("reservoir_h", "Reservoir height", 20, 12, 35), P("port_d", "Water port diameter", 8, 5, 12, 0.5)],
    parts: [
      add("hexagonal cell", "cylinder", ["cell_d", "cell_d", "cell_h"], { sides: 6 }),
      add("joining tabs", "box", [5, 14, "cell_h * 0.6"], { at: ["(cell_d * 0.433 + 1.5) * 0.866", "(cell_d * 0.433 + 1.5) * 0.5", 0], rot: [0, 0, 30], repeat: 3 }),
      cut("soil space", "cylinder", ["cell_d - 2.309 * wall", "cell_d - 2.309 * wall", "cell_h"], { sides: 6, at: [0, 0, "reservoir_h"] }),
      cut("reservoir", "cylinder", ["cell_d - 2.309 * wall - 10", "cell_d - 2.309 * wall - 10", "reservoir_h - 2"], { sides: 6, at: [0, 0, 3] }),
      cut("water ports", "cylinder", ["port_d", "port_d", "wall + 14"], { at: ["(cell_d * 0.433 - wall - 8) * 0.866", "(cell_d * 0.433 - wall - 8) * 0.5", "reservoir_h * 0.5 + 3"], rot: [0, 90, 30], repeat: 6 }),
      cut("joining slots", "box", [8, 14.6, 22], { at: [0, "cell_d * 0.433 - 2", "cell_h - 20"], rot: [0, 0, 90], repeat: 3 }),
    ],
    notes: "One cell: print several. Upright, no supports. Tabs on three walls drop into the rim slots of the next cell.",
  }),

  // ---------- grown in the tree (the sample session) ----------
  "Twin Keel Planter": () => ({
    params: [P("trough_l", "Trough length", 200, 140, 210), P("trough_w", "Trough width", 120, 90, 140), P("rim_h", "Rim height above the keel", 115, 95, 135), WALL(3, 2, 4), P("flat_w", "Resting flat width", 30, 20, 40)],
    parts: [
      add("round keel", "cylinder", ["trough_w", "trough_w", "trough_l"], { at: ["-trough_l / 2", 0, "trough_w / 2"], rot: [0, 90, 0] }),
      add("upper walls", "box", ["trough_l", "trough_w", "rim_h - trough_w / 2"], { at: [0, 0, "trough_w / 2"] }),
      cut("soil space, round bottom", "cylinder", ["trough_w - 2 * wall - 8", "trough_w - 2 * wall - 8", "trough_l - 2 * wall"], { at: ["wall - trough_l / 2", 0, "trough_w / 2"], rot: [0, 90, 0] }),
      cut("soil space, upper", "box", ["trough_l - 2 * wall", "trough_w - 2 * wall", "rim_h"], { at: [0, 0, "trough_w / 2 - 0.5"] }),
      add("divider between the two herbs", "cylinder", ["trough_w * 0.6", "trough_w * 0.6", 3], { at: [-1.5, 0, "wall + trough_w * 0.3 + 2.5"], rot: [0, 90, 0] }),
      add("water funnels", "cylinder", [4, "trough_w * 0.33", "rim_h - wall - 3"], { at: ["trough_l / 2 - wall / 2 - trough_w * 0.165", 0, "wall + 3"], repeat: 2 }),
      cut("funnel bores", "cylinder", [1, "trough_w * 0.33 - 4", "rim_h - wall - 3"], { at: ["trough_l / 2 - wall / 2 - trough_w * 0.165", 0, "wall + 6"], repeat: 2 }),
      cut("resting flat", "box", ["trough_l + 2", "trough_w", flatDrop("trough_w", "flat_w")], { at: [0, 0, -1] }),
    ],
    notes: "Shortened from 240 to 200 mm to fit the printer. Print upright on the resting flat with a brim. No supports.",
  }),
  "Gimbal Herb Cradle": () => ({
    params: [P("ring_d", "Ring diameter", 150, 130, 190), P("pot_h", "Pot height", 110, 80, 130), WALL(2.4, 1.6, 3.2), P("ring_w", "Ring width", 10, 8, 16)],
    parts: [
      add("ring", "cylinder", ["ring_d", "ring_d", 12]),
      cut("ring opening", "cylinder", ["ring_d - 2 * ring_w", "ring_d - 2 * ring_w", 14], { at: [0, 0, -1] }),
      add("pivot uprights", "box", ["ring_w", 16, "pot_h * 0.78 + 8"], { at: ["ring_d / 2 - ring_w / 2", 0, 0], round: 3, repeat: 2 }),
      add("clamp block", "box", [40, 30, 25], { at: [0, "-ring_d / 2 - 12", 0] }),
      add("pot", "cylinder", ["(ring_d - 2 * ring_w - 20) * 0.72", "ring_d - 2 * ring_w - 20", "pot_h"]),
      add("pivot pins", "cylinder", [6, 6, "ring_d / 2 - ring_w / 2 - (ring_d - 2 * ring_w - 20) * 0.42"], { at: ["(ring_d - 2 * ring_w - 20) * 0.42", 0, "pot_h * 0.78"], rot: [0, 90, 0], repeat: 2 }),
      cut("soil space", "cylinder", ["(ring_d - 2 * ring_w - 20) * 0.72 - 2 * wall", "ring_d - 2 * ring_w - 20 - 2 * wall", "pot_h"], { at: [0, 0, 3] }),
      cut("clamp slot", "box", [42, 10, 20], { at: [0, "-ring_d / 2 - 14", 8] }),
    ],
    notes: "Printed as one piece to show the layout: the pot stands inside the ring, held by two pivot pins on uprights. Upright, no supports; the short pins bridge.",
  }),
  "Chime Pods": () => ({
    params: [P("dome_d", "Dome diameter", 100, 80, 110), WALL(2.5), P("open_w", "Planting opening width", 65, 50, 75), P("arm_l", "Hanging arm length", 22, 15, 30), P("stem_l", "Striker stem length", 25, 15, 30)],
    parts: [
      add("dome", "sphere", ["dome_d"], { at: [0, 0, "-dome_d / 2"] }),
      cut("hollow", "sphere", ["dome_d - 2 * wall"], { at: [0, 0, "wall - dome_d / 2"] }),
      add("flat back plate", "cylinder", ["dome_d - 1", "dome_d - 1", 3]),
      add("hanging arm", "box", [18, "arm_l + 26", 3], { at: [0, "dome_d / 2 + arm_l / 2 + 10", 0], round: 9 }),
      add("striker stem", "box", [4, "stem_l + 6", 3], { at: [0, "-dome_d / 2 - stem_l / 2", 0] }),
      add("striker bead", "sphere", [10], { at: [0, "-dome_d / 2 - stem_l - 3", -1.5] }),
      cut("everything behind the back plate", "box", ["dome_d + 160", "dome_d + 160", "dome_d"], { at: [0, 0, "-dome_d"] }),
      cut("planting opening", "box", ["dome_d + 2", "dome_d", "dome_d"], { at: [0, "sqrt(dome_d * dome_d / 4 - open_w * open_w / 4) + dome_d / 2", 3] }),
      cut("hole for the suction cup", "cylinder", [8, 8, 6], { at: [0, "dome_d / 2 + arm_l + 12", -1] }),
    ],
    notes: "Print with the flat back on the bed, dome up, no supports. The bead on its stem is the striker that taps the glass.",
  }),
  "Signal Keel": () => ({
    params: [P("body_d", "Body diameter", 120, 100, 140), P("rim_h", "Rim height above the keel", 115, 95, 135), WALL(3, 2, 5), P("flat_d", "Resting flat", 50, 40, 60), P("arm_l", "Signal arm length", 45, 30, 60)],
    parts: [
      add("round keel", "sphere", ["body_d"]),
      add("upper wall", "cylinder", ["body_d", "body_d", "rim_h - body_d / 2"], { at: [0, 0, "body_d / 2"] }),
      cut("soil space, upper", "cylinder", ["body_d - 2 * wall", "body_d - 2 * wall", "body_d"], { at: [0, 0, "body_d / 2 - 1"] }),
      cut("soil space, lower", "cylinder", ["body_d * 0.8 - 2 * wall - 4", "body_d - 2 * wall", "body_d * 0.3"], { at: [0, 0, "body_d * 0.2"] }),
      add("float tube", "cylinder", [22, 22, "rim_h - body_d * 0.2 + 1"], { at: ["body_d * 0.22", 0, "body_d * 0.2 - 1"] }),
      add("signal post", "box", [5, 12, "rim_h + 28 - body_d * 0.2"], { at: ["body_d * 0.22 + 12.5", 0, "body_d * 0.2 - 1"], round: 1.5 }),
      add("signal arm, raised", "box", [12, 3, "arm_l"], { at: ["body_d * 0.22 + 12.5", 0, "rim_h + 14"], rot: [0, 40, 0] }),
      cut("float tube bore", "cylinder", [18, 18, "rim_h - body_d * 0.2"], { at: ["body_d * 0.22", 0, "body_d * 0.2 + 2"] }),
      cut("resting flat", "box", ["body_d", "body_d", flatDrop("body_d", "flat_d")], { at: [0, 0, -1] }),
    ],
    notes: "Print upright on the resting flat with a brim. The float tube and post stand on the inner floor; the arm leans at 50 degrees, so no supports.",
  }),
};

export const HAND_WRITTEN = Object.keys(HAND);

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

function procedural(idea: Pick<Idea, "name" | "form" | "dimensions">): ShapeProgram {
  const { l, w, h, scale } = printSize(idea);
  const long = Math.max(l, w);
  const short = Math.min(l, w);
  const fit = scale < 1 ? ` Shown at ${Math.round(scale * 100)}% of full size so it fits the printer.` : "";
  switch (archetypeOf(idea)) {
    case "tray": {
      const height = Math.max(18, Math.min(h, 120));
      return {
        params: [range("length", "Length", Math.max(50, long), 40), range("width", "Width", Math.max(40, short), 30), range("height", "Height", height, 14), WALL(2.4)],
        parts: [
          add("tray", "box", ["length", "width", "height"], { round: "min(length, width) * 0.12" }),
          cut("inside", "box", ["length - 2 * wall", "width - 2 * wall", "height"], { at: [0, 0, 3], round: "max(min(length, width) * 0.12 - wall, 0)" }),
          add("divider", "box", ["wall", "width - wall", "height * 0.7"], { at: [0, 0, 1] }),
          cut("finger grips", "box", ["wall + 8", "width * 0.3", "height * 0.3"], { at: ["length / 2", 0, "height * 0.75"], repeat: 2 }),
        ],
        notes: `A scripted sample form for ${idea.name}: an open tray with a divider. Print upright, no supports.${fit}`,
      };
    }
    case "saucer": {
      const d = Math.max(60, Math.round((l + w) / 2));
      return {
        params: [range("dish_d", "Diameter", d, 50), P("base_t", "Base thickness", Math.max(4, Math.min(12, h * 0.5)), 3, 14, 0.5), P("rim_h", "Rim height", 6, 3, 14, 0.5)],
        parts: [
          add("dish", "cylinder", ["dish_d - 8", "dish_d", "base_t + rim_h"]),
          cut("inside the rim", "cylinder", ["dish_d - 14", "dish_d - 6", "rim_h + 1"], { at: [0, 0, "base_t"] }),
          cut("seat ring", "torus", ["dish_d * 0.6", 2], { at: [0, 0, "base_t - 1"] }),
          cut("drain grooves", "box", ["dish_d * 0.22", 2, 1.5], { at: ["dish_d * 0.17", 0, "base_t - 1"], repeat: 6 }),
        ],
        notes: `A scripted sample form for ${idea.name}: a shallow dish. Print flat, no supports.${fit}`,
      };
    }
    case "bowl": {
      const d = Math.max(60, long);
      return {
        params: [range("bowl_d", "Diameter", d, 50), WALL(2.5), P("flat_d", "Resting flat", Math.round(d * 0.4), Math.round(d * 0.3), Math.round(d * 0.55))],
        parts: [
          add("bowl", "sphere", ["bowl_d"]),
          cut("hollow", "sphere", ["bowl_d * 0.92 - 2 * wall"], { at: [0, 0, "wall + bowl_d * 0.08"] }),
          cut("open top", "box", ["bowl_d + 2", "bowl_d + 2", "bowl_d"], { at: [0, 0, "bowl_d * 0.62"] }),
          cut("resting flat", "box", ["bowl_d", "bowl_d", flatDrop("bowl_d", "flat_d")], { at: [0, 0, -1] }),
        ],
        notes: `A scripted sample form for ${idea.name}: a round-bottomed bowl on a small flat. Print upright with a brim.${fit}`,
      };
    }
    case "rail": {
      return {
        params: [range("rail_l", "Length", Math.max(80, long), 60), range("rail_w", "Width", Math.max(20, Math.min(short, 60)), 16, 80), range("rail_h", "Height", Math.max(10, Math.min(h, 40)), 8, 60)],
        parts: [
          add("rail", "box", ["rail_l", "rail_w", "rail_h"], { round: 3 }),
          cut("channel", "box", ["rail_l + 2", "rail_w * 0.6", "rail_h"], { at: [0, 0, "rail_h * 0.4"] }),
          cut("notches", "box", [6, "rail_w + 2", "rail_h"], { at: ["rail_l * 0.25", 0, "rail_h * 0.7"], repeat: 2 }),
          cut("screw holes", "cylinder", [5, 5, "rail_h"], { at: ["rail_l * 0.42", 0, -1], repeat: 2 }),
        ],
        notes: `A scripted sample form for ${idea.name}: a channelled rail with notches. Print flat, no supports.${fit}`,
      };
    }
    case "stand": {
      return {
        params: [range("width", "Width", Math.max(50, short), 40), range("depth", "Depth", Math.max(60, Math.min(long, 140)), 50), range("height", "Back height", Math.max(40, Math.min(h, 160)), 30), P("slot_w", "Slot width", 12, 6, 24)],
        parts: [
          add("base", "box", ["width", "depth", 12], { round: 6 }),
          add("back", "box", ["width", 30, "height"], { at: [0, "depth / 2 - 15", 0], round: 6 }),
          cut("resting slot", "box", ["width + 2", "slot_w", 20], { at: [0, "depth / 2 - 38 - slot_w / 2", 5], rot: [-10, 0, 0] }),
          cut("cable notch", "box", [16, 30, 14], { at: [0, "10 - depth / 2", -1] }),
        ],
        notes: `A scripted sample form for ${idea.name}: a slotted stand. Print upright, no supports.${fit}`,
      };
    }
    case "ring": {
      const d = Math.max(50, Math.min(long, 160));
      return {
        params: [range("ring_d", "Ring diameter", d, 40), P("ring_w", "Ring width", 10, 6, 20), P("ring_t", "Thickness", Math.max(6, Math.min(16, h * 0.2)), 4, 20, 0.5)],
        parts: [
          add("ring", "cylinder", ["ring_d", "ring_d", "ring_t"]),
          add("hanging tab", "box", [24, 34, "ring_t"], { at: [0, "ring_d / 2 + 10", 0], round: 10 }),
          cut("ring opening", "cylinder", ["ring_d - 2 * ring_w", "ring_d - 2 * ring_w", "ring_t + 2"], { at: [0, 0, -1] }),
          cut("hanging hole", "cylinder", [8, 8, "ring_t + 2"], { at: [0, "ring_d / 2 + 16", -1] }),
        ],
        notes: `A scripted sample form for ${idea.name}: a flat ring with a hanging tab. Print flat, no supports.${fit}`,
      };
    }
    default: {
      const d = Math.max(50, Math.min(short, 180));
      const height = Math.max(40, Math.min(h, 200));
      return {
        params: [range("pot_d", "Top diameter", d, 40), range("pot_h", "Height", height, 30), WALL(2.4), P("taper", "Base width, % of top", 80, 60, 100)],
        parts: [
          add("pot", "cylinder", ["pot_d * taper / 100", "pot_d", "pot_h"]),
          add("rim", "cylinder", ["pot_d - 2", "pot_d + 4", 6], { at: [0, 0, "pot_h - 6"] }),
          cut("inside", "cylinder", ["pot_d * taper / 100 - 2 * wall", "pot_d - 2 * wall", "pot_h"], { at: [0, 0, 3] }),
          cut("drain holes", "cylinder", [6, 6, 6], { at: ["pot_d * taper / 100 * 0.25", 0, -1], repeat: 3 }),
        ],
        notes: `A scripted sample form for ${idea.name}: a tapered pot with drain holes. Print upright, no supports.${fit}`,
      };
    }
  }
}

/** The scripted shape program for an idea: hand-written when the idea is one of the example's, otherwise a familiar form sized to it. */
export function demoProgram(idea: Pick<Idea, "name" | "form" | "dimensions">): ShapeProgram {
  return (HAND[idea.name.trim()] ?? (() => procedural(idea)))();
}
