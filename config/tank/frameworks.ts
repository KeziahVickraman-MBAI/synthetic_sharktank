// Stage 6: the one framework the Sharks score against, with its scoring anchors.
// Design thinking's three lenses: desirability, viability, feasibility (DVF). Each is scored
// 1 to 10, so an idea's total is out of 30.
// Pure data and text: safe on the server, in the browser and in tests.
import { LENSES, LENS_MAX, TOTAL_MAX, type LensId } from "../../src/lib/tank/types";

export const FRAMEWORK_SOURCES = {
  design_thinking: "Design thinking: the three lenses of desirability, feasibility and viability (Tim Brown, Change by Design, 2009).",
} as const;

/** The three points on the 1 to 10 scale that are described in words. The scores between them are in between. */
export const ANCHOR_BANDS = [
  { id: "low", range: "1–2", prompt: "1-2" },
  { id: "mid", range: "5", prompt: "5" },
  { id: "high", range: "9–10", prompt: "9-10" },
] as const;
export type AnchorBand = (typeof ANCHOR_BANDS)[number]["id"];

const LENS_DETAIL: Record<LensId, { gloss: string; anchors: Record<AnchorBand, string> }> = {
  desirability: {
    gloss: "Would the household in the brief want it, understand it at once, keep using it and tell someone about it?",
    anchors: {
      low: "The household in the brief would not notice if it did not exist. It solves a problem they do not have, or one a product they own already solves.",
      mid: "It answers the stated problem and they would use it, but they would not miss it or mention it.",
      high: "They would understand it in one sentence, want it on sight, use it in the first week and show it to someone.",
    },
  },
  viability: {
    gloss: "Can it be part of a business that lasts: what it costs to make, ship and support, the price a store can charge, and when the money comes back?",
    anchors: {
      low: "The cost of the parts, shipping, returns and any running service cannot fit under the price in the brief, or it can be undercut the week it launches.",
      mid: "The money works on paper if one assumption holds: a price point, a return rate or the cost of a key part.",
      high: "A clear margin at the brief's price, cheap to ship and support, money back from the first batch, and hard to undercut.",
    },
  },
  feasibility: {
    gloss: "Can it be built now with parts a small seller can buy, and does the device really do what the pitch says, in a real home, every day?",
    anchors: {
      low: "It cannot do what it claims with parts available today, or it depends on sensing or on-device intelligence that would not be reliable in a real home.",
      mid: "It can be built, with one or two open questions (a sensor's accuracy, battery life, a moving part) that only a working prototype will settle.",
      high: "Known parts doing a job they already do well. A working unit could be on a bench this month, and what it claims can be shown.",
    },
  },
};

export interface LensFramework {
  id: LensId;
  label: string;
  framework: string;
  question: string;
  gloss: string;
  anchors: Record<AnchorBand, string>;
}

/** The three lenses in the order the Sharks score them (the same order as LENSES in types.ts). */
export const LENS_FRAMEWORKS: LensFramework[] = LENSES.map((l) => ({ ...l, ...LENS_DETAIL[l.id] }));
export const lensFramework = (id: LensId) => LENS_FRAMEWORKS.find((l) => l.id === id)!;

/** The framework as the text block every Shark prompt uses. */
export function frameworksText(): string {
  const lines: string[] = [
    `THE THREE LENSES (design thinking: desirability, viability, feasibility). Score each one from 1 to ${LENS_MAX}, a whole number, so an idea's total is out of ${TOTAL_MAX}. The anchors describe 1-2, 5 and 9-10; the scores between them are in between.`,
  ];
  LENS_FRAMEWORKS.forEach((l, k) => {
    lines.push("", `${k + 1}. ${l.label.toUpperCase()}. ${l.question} ${l.gloss}`);
    for (const band of ANCHOR_BANDS) lines.push(`   ${band.prompt}: ${l.anchors[band.id]}`);
  });
  return lines.join("\n");
}
