// What each part of a shape program is made of in the product look of the 3D viewer, read from
// the words in its name. The printed STL is always one piece of one plastic; this is how the
// finished product would look: a moulded shell, coloured buttons, a glowing light ring, a glass
// screen, a fabric grille, metal pins. Openings named as a light, a screen or a grille are shown
// filled ("inlays"); other openings stay open (microphone holes, a card slot, a port).
// Pure: safe in the browser, on the server and in tests.
import type { ShapePart, ShapeProgram } from "./types";

export type Finish =
  | "shell" | "trim" | "accent" | "silicone" | "paper" | "light" | "screen" | "eink" | "fabric" | "metal" | "brass" | "clear" | "rubber" | "hole"
  // Named materials and colours a product can ask for by a word in a part's name ("graphite card shell",
  // "aluminium clip", "coral button"), so a model can look like a real two-tone product, not one white blob.
  | "graphite" | "aluminium" | "wood" | "coral" | "mint" | "sun" | "sky" | "sage" | "clay" | "navy";

// The first match wins. Lower-case part names.
const RULES: [RegExp, Finish][] = [
  [/\bgraphite\b/, "graphite"],
  [/\baluminium\b|\balloy\b/, "aluminium"],
  [/\bwood\b|\bbamboo\b|\boak\b/, "wood"],
  [/\bcoral\b/, "coral"],
  [/\bmint\b/, "mint"],
  [/\bsun\b/, "sun"],
  [/\bsky\b/, "sky"],
  [/\bsage\b/, "sage"],
  [/\bclay\b/, "clay"],
  [/\bnavy\b/, "navy"],
  [/e-ink/, "eink"],
  [/\b(light|lights|glow|lamp|led|status)\b/, "light"],
  [/screen|e-ink|display window|scene window|name window|\blens\b/, "screen"],
  [/grille|fabric|\bmesh\b/, "fabric"],
  [/\bbell\b|winding key|\bbrass\b/, "brass"],
  [/pivot|shaft|\bpole\b|\baxle\b|hinge|\brail\b|\bscrew\b|bearing|\bpin\b|spring/, "metal"],
  [/\bjar\b|\bdome\b|glass|clear/, "clear"],
  [/squeeze|silicone/, "silicone"],
  [/printed note|paper|receipt/, "paper"],
  [/\bfoot\b|\bfeet\b|\bpad\b|grip strip|rubber/, "rubber"],
  [/button|press|knob|lever|\bdial\b|\bgrip\b|\brim\b|turning|\blid\b|\bclip\b|\bflag\b|\bvane\b|\bpeg\b|\bbead\b|\bloop\b|\bkey\b|\btop\b|\bhook tip\b|\bjaw\b|\bmic\b/, "accent"],
];

/**
 * The finish of one part. An opening is a "hole" unless it is a light, a screen or a grille.
 * ("trim" is never read from a name: the viewer gives it to a coloured part too big to be a
 * control, so a large ring or top reads as a second moulded colour, not as a toy.)
 */
export function partFinish(part: Pick<ShapePart, "name" | "op">): Finish {
  const name = part.name.toLowerCase();
  const hit = RULES.find(([re]) => re.test(name))?.[1];
  if (part.op === "cut") return hit === "light" || hit === "screen" || hit === "eink" || hit === "fabric" ? hit : "hole";
  return hit ?? "shell";
}

/** A coloured part bigger than this share of the whole model is a second moulded colour ("trim"), not a control. */
export const TRIM_SHARE = 0.12;

/** The finish a piece is shown in, given its part and that part's share of the model's volume (0 to 1). */
export function shownFinish(part: Pick<ShapePart, "name" | "op">, share: number): Finish {
  const f = partFinish(part);
  if (f === "hole") return "shell";
  return f === "accent" && share > TRIM_SHARE ? "trim" : f;
}

/** The openings to show filled: their indexes in the program. */
export const inlayIndexes = (program: ShapeProgram): number[] => program.parts.flatMap((p, i) => (p.op === "cut" && partFinish(p) !== "hole" ? [i] : []));

/** Plain words for a finish, for the part labels. */
export const FINISH_WORDS: Record<Finish, string> = {
  shell: "Moulded shell",
  trim: "Two-tone moulded part",
  silicone: "Soft-touch silicone",
  paper: "Printed paper",
  accent: "Coloured control",
  light: "Light pipe",
  screen: "Glass screen",
  eink: "E-ink display",
  fabric: "Fabric grille",
  metal: "Metal",
  brass: "Brass",
  clear: "Clear plastic",
  rubber: "Soft rubber",
  hole: "Opening",
  graphite: "Soft-touch graphite",
  aluminium: "Brushed aluminium",
  wood: "Bamboo",
  coral: "Coral plastic",
  mint: "Mint plastic",
  sun: "Sun-yellow plastic",
  sky: "Sky-blue plastic",
  sage: "Sage soft-touch",
  clay: "Clay soft-touch",
  navy: "Navy soft-touch",
};
