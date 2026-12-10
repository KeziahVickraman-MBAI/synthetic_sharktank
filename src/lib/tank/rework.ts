// The rework loop: at each checkpoint of the journey, the feedback an idea got there can be turned
// straight into its next version.
//   Ideas      "Augment with AI" (an instruction you type)                 -> version n+1
//   Prototype  the design scores: the weakest of usability, practicality
//              (functionality, form) and aesthetics (feel), and the fix  -> version n+1, rebuilt and scored again
//   Sharks     the panel's verdicts: the weakest lens, what the harshest
//              Shark said about it, the Contrarian's penalty, open questions,
//              and each Shark's suggestion (the person picks which to apply) -> version n+1, then judge again
// A new version takes the idea's place (same id, so it stays kept); the version it replaces is kept
// in `idea.earlier` with the scores it had and where the rework came from, so the trail shows
// whether each round paid off. Pure: safe on the server, in the browser and in tests.
import { DESIGN_DIMENSIONS, HEADLINE_KEYS, reviewIsCurrent, type DesignKey } from "./designReview";
import { lensLabel, readPanel } from "./panel";
import { TOTAL_MAX, type Idea, type IdeaVersion, type LensId, type TankSession } from "./types";
import { tankShark } from "../../../config/tank/sharks";

export const REWORK_FROM = ["ideas", "prototype", "sharks"] as const;
export type ReworkFrom = (typeof REWORK_FROM)[number];
export const isReworkFrom = (v: unknown): v is ReworkFrom => typeof v === "string" && (REWORK_FROM as readonly string[]).includes(v);

/** Finishes "Reworked from …". */
export const REWORK_LABEL: Record<ReworkFrom, string> = { ideas: "an instruction on the Ideas board", prototype: "its design scores on the Prototype", sharks: "the Sharks' verdicts" };

/** Scores a version had when it was reworked, by name: "usability" 6, or "total" 21. */
export type ScoreSnapshot = Record<string, number>;

export interface Feedback {
  from: ReworkFrom;
  /** For the person: the points the rework will address, in order. */
  points: string[];
  /** For the model: the full instruction. */
  instruction: string;
  /** For sample runs: the one change, short enough to read in the new description. */
  step: string;
  scores: ScoreSnapshot;
  /** Sharks only: each Shark's suggested change (tank_shark 2.2), and whether this rework applies it. */
  suggestions?: SharkSuggestion[];
}

/** One Shark's suggestion for an idea: the change that would raise its lowest score on it. */
export interface SharkSuggestion {
  sharkId: string;
  shark: string;
  lens: LensId;
  score: number;
  text: string;
  /** In this rework's instruction (every suggestion unless the person left it out). */
  used: boolean;
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const trimDot = (s: string) => s.trim().replace(/[.\s]+$/, "");
const NOTE_MAX = 300;
export const cleanNote = (raw: unknown) => (typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, NOTE_MAX) : "");

// ---------- Prototype: the design scores ----------

export function designFeedback(idea: Idea): Feedback | null {
  const m = idea.model3d;
  if (!m?.review || !reviewIsCurrent(m)) return null;
  const sc = m.review.scores;
  const weakest = [...DESIGN_DIMENSIONS].sort((a, b) => sc[a.key].score - sc[b.key].score).slice(0, 2);
  const label = (k: DesignKey) => DESIGN_DIMENSIONS.find((d) => d.key === k)!.label.toLowerCase();
  const line = HEADLINE_KEYS.map((k) => {
    const subs = DESIGN_DIMENSIONS.filter((d) => d.parent === k);
    return `${label(k)} ${sc[k].score}${subs.length ? ` (${subs.map((d) => `${label(d.key)} ${sc[d.key].score}`).join(", ")})` : ""}`;
  }).join(", ");
  const points = [...weakest.map((d) => `${d.label} ${sc[d.key].score}/10: ${trimDot(sc[d.key].reason)}.`), `Suggested change: ${trimDot(m.review.improve)}.`];
  return {
    from: "prototype",
    points,
    instruction: [
      `The 3D prototype of this product was reviewed on the design dimensions (out of 10): ${line}.`,
      ...weakest.map((d) => `Weak: ${label(d.key)} ${sc[d.key].score}/10. ${trimDot(sc[d.key].reason)}.`),
      `Suggested change: ${trimDot(m.review.improve)}.`,
      "Rework the product so its weakest dimensions improve, with the change visible in the physical object, and keep what already scores well.",
    ].join(" "),
    step: lower(trimDot(m.review.improve)),
    scores: Object.fromEntries(DESIGN_DIMENSIONS.map((d) => [d.key, sc[d.key].score])),
  };
}

// ---------- Sharks: the panel's verdicts ----------

/**
 * The panel's verdicts on this idea, if the Sharks judged this version of it. `skip`: the Sharks
 * whose suggestion the person left out; every other suggestion goes into the instruction.
 */
export function sharkFeedback(s: TankSession, idea: Idea, skip: readonly string[] = []): Feedback | null {
  const panel = readPanel(s);
  const rank = panel?.ranking.find((r) => r.idea_id === idea.id);
  if (!panel || !rank || reworkedSince(idea, panel.created_at)) return null;
  const evals = panel.evaluations.filter((e) => e.idea_id === idea.id);
  const lenses = Object.keys(rank.lens) as LensId[];
  const weakest = [...lenses].sort((a, b) => rank.lens[a] - rank.lens[b])[0];
  const harshest = [...evals].sort((a, b) => a.scores[weakest] - b.scores[weakest])[0];
  const contrarian = evals.find((e) => e.generic_penalty > 0);
  const questions = [...new Set(evals.map((e) => trimDot(e.question)).filter(Boolean))].slice(0, 2);
  const outs = evals.filter((e) => e.stance === "out").map((e) => tankShark(e.shark_id).name);
  const lensLine = lenses.map((l) => `${lensLabel(l).toLowerCase()} ${rank.lens[l]}`).join(", ");
  const suggestions: SharkSuggestion[] = evals
    .filter((e) => e.suggestion?.trim())
    .map((e) => {
      const low = [...lenses].sort((a, b) => e.scores[a] - e.scores[b])[0];
      return { sharkId: e.shark_id, shark: tankShark(e.shark_id).name, lens: low, score: e.scores[low], text: trimDot(e.suggestion!), used: !skip.includes(e.shark_id) };
    });
  const chosen = suggestions.filter((x) => x.used);

  const points = [
    `Weakest lens: ${lensLabel(weakest)} ${rank.lens[weakest]}/10.${harshest ? ` ${tankShark(harshest.shark_id).name}: “${trimDot(harshest.why[weakest])}.”` : ""}`,
    ...(contrarian ? [`${tankShark(contrarian.shark_id).name} took ${contrarian.generic_penalty} off for being generic: “${trimDot(contrarian.verdict)}.”`] : []),
    // With suggestions, the questions stay in the instruction; the list shows the suggestions instead.
    ...(suggestions.length ? [] : questions.map((q) => `Open question: ${q}?`.replace(/\?\?$/, "?"))),
    ...(outs.length ? [`Out: ${outs.join(", ")}.`] : []),
  ];
  return {
    from: "sharks",
    points,
    instruction: [
      `A panel of four Sharks scored this product ${rank.total}/${TOTAL_MAX} (${lensLine}, out of 10 each)${rank.penalty ? `, minus ${rank.penalty} for being generic` : ""}; ${rank.ins} in, ${rank.outs} out.`,
      harshest ? `Weakest lens: ${lensLabel(weakest).toLowerCase()}. The harshest Shark said: "${trimDot(harshest.why[weakest])}."` : "",
      contrarian ? `The Contrarian said: "${trimDot(contrarian.verdict)}."` : "",
      questions.length ? `Questions they want answered: ${questions.map((q) => `${q}?`.replace(/\?\?$/, "?")).join(" ")}` : "",
      chosen.length ? `Make these changes the Sharks suggested, each one visible in the product: ${chosen.map((x) => `${x.shark} (${lensLabel(x.lens).toLowerCase()} ${x.score}/10): ${x.text}.`).join(" ")}` : "",
      "Rework the product to answer this feedback, strengthening the weakest lens, without drifting back to the obvious product.",
    ]
      .filter(Boolean)
      .join(" "),
    step: chosen.length ? lower(chosen[0].text) : `answer the Sharks on ${lensLabel(weakest).toLowerCase()}${harshest ? `: ${lower(trimDot(harshest.why[weakest]))}` : ""}`,
    scores: { total: rank.total, ...rank.lens },
    ...(suggestions.length ? { suggestions } : {}),
  };
}

// ---------- the trail ----------

/** Has the idea been replaced by a newer version since this moment? */
export function reworkedSince(idea: Idea, iso: string | null | undefined): boolean {
  if (!iso) return false;
  const t = Date.parse(iso);
  return (idea.earlier ?? []).some((v) => Date.parse(v.replaced_at) > t);
}

/** The ideas the Sharks judged that have a newer version than the one they saw. */
export function staleAfterPanel(s: TankSession): Idea[] {
  const panel = readPanel(s);
  if (!panel) return [];
  return panel.option_ids.map((id) => s.ideas.find((i) => i.id === id)).filter((i): i is Idea => !!i && reworkedSince(i, panel.created_at));
}

export interface TrailStep {
  version: number; // 1 = the first
  name: string;
  current: boolean;
  /** Why the NEXT version was made: where the rework came from and the scores this one had then. */
  reworked: { from: ReworkFrom; scores: ScoreSnapshot | null; instruction: string | null } | null;
  change: string | null; // the model's sentence on what this version changed (current only; earlier ones are in the log)
}

/** Every version of an idea, first to current. */
export function versionTrail(idea: Idea): TrailStep[] {
  const earlier = idea.earlier ?? [];
  const steps: TrailStep[] = earlier.map((v: IdeaVersion, k) => ({
    version: k + 1,
    name: v.name,
    current: false,
    reworked: { from: v.reworked_from ?? "ideas", scores: v.scores ?? null, instruction: earlier[k + 1]?.instruction ?? idea.instruction },
    change: null,
  }));
  steps.push({ version: earlier.length + 1, name: idea.name, current: true, reworked: null, change: idea.change });
  return steps;
}

/** The current version's scores of the same kind, to set beside an earlier snapshot. */
export function currentScores(s: TankSession, idea: Idea, from: ReworkFrom): ScoreSnapshot | null {
  if (from === "prototype") {
    const m = idea.model3d;
    return m?.review && reviewIsCurrent(m) ? Object.fromEntries(DESIGN_DIMENSIONS.map((d) => [d.key, m.review!.scores[d.key].score])) : null;
  }
  if (from === "sharks") {
    const panel = readPanel(s);
    const rank = panel?.ranking.find((r) => r.idea_id === idea.id);
    return panel && rank && !reworkedSince(idea, panel.created_at) ? { total: rank.total, ...rank.lens } : null;
  }
  return null;
}

/** The headline numbers of a snapshot, for one line: design scores show usability/practicality/aesthetics, the Sharks' the total. */
export function headline(from: ReworkFrom, sc: ScoreSnapshot): { label: string; value: number; max: number }[] {
  if (from === "sharks") return [{ label: "Sharks", value: sc.total, max: TOTAL_MAX }];
  if (from === "prototype") return HEADLINE_KEYS.map((k) => ({ label: DESIGN_DIMENSIONS.find((d) => d.key === k)!.label, value: sc[k], max: 10 })).filter((x) => typeof x.value === "number");
  return [];
}

/** The version number of an idea as it was at a moment (1 = first): the version the Sharks judged, for a panel's created_at. */
export function versionAt(idea: Idea, iso: string | null | undefined): number {
  const t = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t)) return (idea.earlier?.length ?? 0) + 1;
  return (idea.earlier ?? []).filter((v) => Date.parse(v.replaced_at) <= t).length + 1;
}
/** The idea's current version number (1 = first). */
export const versionOf = (idea: Idea): number => (idea.earlier?.length ?? 0) + 1;

/**
 * How the judged version's Sharks total compares with the version before it (when that one was
 * judged and then reworked from the Sharks): the number the rework loop is trying to push up.
 */
export function sinceLastRound(idea: Idea, panel: { created_at: string; ranking: { idea_id: string; total: number }[] }): { version: number; was: number; now: number; delta: number } | null {
  const now = panel.ranking.find((r) => r.idea_id === idea.id)?.total;
  if (now === undefined) return null;
  const t = Date.parse(panel.created_at);
  const before = (idea.earlier ?? []).map((v, k) => ({ v, version: k + 1 })).filter(({ v }) => Date.parse(v.replaced_at) <= t);
  const last = before.at(-1);
  if (!last || last.v.reworked_from !== "sharks" || typeof last.v.scores?.total !== "number") return null;
  const was = last.v.scores.total;
  return { version: last.version, was, now, delta: Math.round((now - was) * 10) / 10 };
}

/**
 * The scoreboard of the rework loop: the idea reworked most recently whose new version the Sharks
 * have judged, with its total against the version before. Null when no judged version came from a
 * Sharks rework, or while a newer version still waits to be judged (the banner shows that instead).
 */
export function latestRound(s: TankSession): { idea: Idea; version: number; from: number; was: number; now: number; delta: number } | null {
  const panel = readPanel(s);
  if (!panel || staleAfterPanel(s).length) return null;
  const rounds = panel.option_ids
    .map((id) => s.ideas.find((i) => i.id === id))
    .filter((i): i is Idea => !!i)
    .map((idea) => ({ idea, since: sinceLastRound(idea, panel), at: Date.parse(idea.earlier?.at(-1)?.replaced_at ?? "") || 0 }))
    .filter((x) => x.since)
    .sort((a, b) => b.at - a.at);
  const top = rounds[0];
  return top ? { idea: top.idea, version: versionOf(top.idea), from: top.since!.version, was: top.since!.was, now: top.since!.now, delta: top.since!.delta } : null;
}
