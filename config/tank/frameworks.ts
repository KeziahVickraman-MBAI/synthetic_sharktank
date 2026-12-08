// Stage 6: the named frameworks the Sharks score against, with their scoring anchors.
// Three sources, kept faithful to what each author wrote:
// - Design thinking's three lenses: desirability, feasibility, viability.
// - Peter Drucker's seven sources of innovative opportunity.
// - Margaret Boden's three kinds of creativity: combinational, exploratory, transformational.
// Pure data and text: safe on the server, in the browser and in tests.
import { BODEN_LEVELS, DRUCKER_SOURCES, LENSES, LENS_MAX, type BodenLevel, type DruckerSource, type LensId } from "../../src/lib/tank/types";

export const FRAMEWORK_SOURCES = {
  design_thinking: "Design thinking: the three lenses of desirability, feasibility and viability (Tim Brown, Change by Design, 2009).",
  drucker: "Peter Drucker, Innovation and Entrepreneurship (1985): the seven sources of innovative opportunity.",
  boden: "Margaret Boden, The Creative Mind: Myths and Mechanisms (second edition, 2004): combinational, exploratory and transformational creativity.",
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
    gloss: "Does it make sense to people and for people: would the person in the brief want it, and keep using it?",
    anchors: {
      low: "The person in the brief would not notice if it did not exist. It solves a problem they do not have, or one they have already solved.",
      mid: "It answers the stated problem and they would use it, but they would not miss it or mention it.",
      high: "They would want it on sight, use it in the first week and show it to someone.",
    },
  },
  feasibility: {
    gloss: "Is it functionally possible now, with the materials, parts and processes the brief allows?",
    anchors: {
      low: "It cannot be made as described inside the brief's constraints: it needs parts, tolerances or processes the brief rules out.",
      mid: "It can be made, with one or two open questions (a moving part, a seal, a tolerance) that only a prototype will settle.",
      high: "One or two simple parts in common materials. It could be printed or moulded this month with no open questions.",
    },
  },
  viability: {
    gloss: "Can it be part of a business that lasts: cost to make, price, shipping and returns?",
    anchors: {
      low: "The cost to make, ship and replace it cannot fit under the price in the brief, or it can be undercut the week it launches.",
      mid: "The money works on paper if one assumption holds: a price point, a return rate or a tooling quote.",
      high: "A clear margin at the brief's price and first-batch budget, cheap to ship and hard to undercut.",
    },
  },
  market_need: {
    gloss: "Is there evidence of an opening? Name the one source of innovation, from Drucker's seven, that the idea draws on most.",
    anchors: {
      low: "No source can be named: nothing has changed and nothing is unmet, or the need is already fully served.",
      mid: "A real source can be named, but other products already serve it.",
      high: "A named source, with evidence from the brief, that nobody is serving yet.",
    },
  },
  novelty: {
    gloss: "How new is it, and in what way? Name the level of creativity, from Boden's three, that it reaches.",
    anchors: {
      low: "Derivative: it already exists. A shopper would call it by its category name.",
      mid: "Combinational: familiar parts joined in a way that is new, but that anyone might have expected.",
      high: "Transformational: it drops a rule the whole category obeys, and it still works.",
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

/** The five lenses in the order the Sharks score them (the same order as LENSES in types.ts). */
export const LENS_FRAMEWORKS: LensFramework[] = LENSES.map((l) => ({ ...l, ...LENS_DETAIL[l.id] }));
export const lensFramework = (id: LensId) => LENS_FRAMEWORKS.find((l) => l.id === id)!;

// Drucker lists the seven in falling order of reliability: the first four show up inside a
// business or its industry, the last three are changes in the world outside it.
const DRUCKER_DETAIL: Record<DruckerSource, { n: number | null; where: "inside" | "outside" | null; gloss: string }> = {
  unexpected: { n: 1, where: "inside", gloss: "An unexpected success, failure or outside event: something sells, fails or gets used in a way nobody planned." },
  incongruity: { n: 2, where: "inside", gloss: "A gap between how things really are and how everyone assumes they are, or thinks they ought to be." },
  process_need: { n: 3, where: "inside", gloss: "A weak or missing step in a job people already do. The task is known; one link in it does not work." },
  industry_change: { n: 4, where: "inside", gloss: "A shift in how an industry or market is structured that catches the established sellers unawares." },
  demographics: { n: 5, where: "outside", gloss: "A change in the population: its size, age, households, income, work or where people live." },
  perception: { n: 6, where: "outside", gloss: "A change in perception, mood or meaning: the facts are the same but people now see them differently." },
  new_knowledge: { n: 7, where: "outside", gloss: "New knowledge, scientific or not: a discovery, material or technique that makes something possible for the first time." },
  none: { n: null, where: null, gloss: "The idea does not draw on any of the seven. Nothing has changed and nothing is unmet." },
};

export interface DruckerInfo {
  id: DruckerSource;
  label: string;
  n: number | null; // Drucker's own numbering, 1 to 7; null for "no clear source"
  where: "inside" | "outside" | null; // inside a business or its industry, or in the world outside
  gloss: string;
}
export const DRUCKER: DruckerInfo[] = DRUCKER_SOURCES.map((d) => ({ ...d, ...DRUCKER_DETAIL[d.id] }));
export const druckerInfo = (id: DruckerSource) => DRUCKER.find((d) => d.id === id) ?? DRUCKER[DRUCKER.length - 1];

// Boden names three kinds of creativity. "Derivative" is our word for an idea that reaches none of them.
const BODEN_DETAIL: Record<BodenLevel, { n: number; gloss: string; band: [number, number] }> = {
  derivative: { n: 0, gloss: "Reaches none of Boden's three: a copy, or a small tweak, of something that already exists.", band: [1, 2] },
  combinational: { n: 1, gloss: "Familiar ideas put together in an unfamiliar way.", band: [3, 5] },
  exploratory: { n: 2, gloss: "Explores an accepted style of thinking and finds a place in it nobody had reached.", band: [6, 8] },
  transformational: { n: 3, gloss: "Changes one of the rules that define the style, so that something impossible before becomes possible.", band: [9, 10] },
};

export interface BodenInfo {
  id: BodenLevel;
  label: string;
  n: number; // 0 = none of Boden's three, then 1 to 3
  gloss: string;
  band: [number, number]; // the novelty scores that usually go with this level
}
export const BODEN: BodenInfo[] = BODEN_LEVELS.map((b) => ({ id: b.id, label: b.label, ...BODEN_DETAIL[b.id] }));
export const bodenInfo = (id: BodenLevel) => BODEN.find((b) => b.id === id) ?? BODEN[0];

/** The frameworks as the text block every Shark prompt uses. */
export function frameworksText(): string {
  const lines: string[] = [`THE FIVE LENSES. Score each one from 1 to ${LENS_MAX}, a whole number. The anchors describe 1-2, 5 and 9-10; the scores between them are in between.`];
  LENS_FRAMEWORKS.forEach((l, k) => {
    lines.push("", `${k + 1}. ${l.label.toUpperCase()} (${l.framework}). ${l.question} ${l.gloss}`);
    for (const band of ANCHOR_BANDS) lines.push(`   ${band.prompt}: ${l.anchors[band.id]}`);
    if (l.id === "market_need") {
      lines.push("   Name ONE source in drucker_source. Drucker's seven sources of innovation, then the value to use when none applies:");
      for (const d of DRUCKER) lines.push(`   - ${d.id}: ${d.label}. ${d.gloss}`);
    }
    if (l.id === "novelty") {
      lines.push("   Name ONE level in boden_level. Boden's three kinds of creativity, and the value to use when an idea reaches none of them:");
      for (const b of BODEN) lines.push(`   - ${b.id}: ${b.gloss} Novelty score usually ${b.band[0]} to ${b.band[1]}.`);
    }
  });
  return lines.join("\n");
}
