// Stage 6: the arithmetic of the Shark panel (BUILD.md section 5.7). Pure functions: which
// options are judged, checking and storing a Shark's reply, the ranking (three lenses, out of 30),
// the disagreements, the three call-outs, and how far a run has got. No I/O, so it runs on the server, in the browser and in tests.
import type { z } from "zod";
import { TANK_SHARKS } from "../../../config/tank/sharks";
import { MAX_SHORTLIST, typicalBaseline } from "./actions";
import { UserError } from "./errors";
import { LENSES, LENS_IDS, LENS_MAX, shortlist, type CalloutId, type Idea, type LensId, type PanelCallout, type PanelRank, type PanelSplit, type PanelState, type SharkEvalOutput, type SharkEvaluation, type TankSession } from "./types";

export const SHARK_IDS: string[] = TANK_SHARKS.map((s) => s.id);
/** The one Shark whose generic penalty counts. */
export const CONTRARIAN_ID: string = TANK_SHARKS.find((s) => s.contrarian)!.id;
/** Two Sharks this many points apart on one lens for one option is a split. */
export const SPLIT_GAP = 3;
export const PENALTY_MAX = 10;
/** The Sharks screen shows this many disagreements before "Show all". */
export const SPLITS_SHOWN = 3;

export type SharkReply = z.infer<typeof SharkEvalOutput>;

const round1 = (v: number) => Math.round(v * 10) / 10;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const lensLabel = (id: LensId) => LENSES.find((l) => l.id === id)?.label ?? id;

// ---------- which options are judged ----------

export interface PanelOptions {
  /** The ideas the Sharks will see, in the order they see them: the shortlist, then the control. */
  options: Idea[];
  /** The baseline idea added as a control, or null when none is added. */
  control: Idea | null;
  /** The most typical baseline idea, whether or not it is being added. */
  typical: Idea | null;
  /** True when that idea is already on the shortlist, so it is judged as an option, not added again. */
  typicalShortlisted: boolean;
}

/**
 * The shortlist (in the order the ideas were created, at most four) plus, when asked for, the most
 * typical baseline idea as a control. Throws a UserError when nothing is shortlisted.
 */
export function panelOptions(s: TankSession, withControl = true): PanelOptions {
  const listed = shortlist(s).slice(0, MAX_SHORTLIST);
  if (!listed.length) throw new UserError("Shortlist at least one idea before bringing in the Sharks.");
  const typical = typicalBaseline(s);
  const typicalShortlisted = !!typical && listed.some((i) => i.id === typical.id);
  const control = withControl && typical && !typicalShortlisted ? typical : null;
  return { options: control ? [...listed, control] : listed, control, typical, typicalShortlisted };
}

// ---------- one Shark's reply ----------

/** A verdict must say something: at least two sentences and this many words. */
export const VERDICT_MIN_WORDS = 15;
/** A suggestion names one concrete change, so it needs a few words ("Drop the monthly fee" is too thin to act on). */
export const SUGGESTION_MIN_WORDS = 6;
/** At or below this measured novelty index, the Contrarian may not take nothing off. */
export const GENERIC_INDEX = 35;
const sentences = (t: string) => t.split(/(?<=[.?!])\s+(?=\S)/).filter((x) => /\w/.test(x)).length;
const words = (t: string) => t.split(/\s+/).filter((w) => /\w/.test(w)).length;

/**
 * Checks beyond the schema, in words the model can act on: every option number exactly once,
 * every score from 1 to 10, and (for the Contrarian) a penalty from 0 to 10. Then the quality
 * checks that send a lazy reply back once with feedback: a verdict of at least two sentences and
 * 15 words, a question that ends in a question mark, and, for the Contrarian, some points off any
 * option whose measured novelty index is 35 or below (`novelty`, one entry per option, null when
 * not measured). Null when fine.
 */
export function checkSharkReply(reply: SharkReply, count: number, contrarian: boolean, novelty: (number | null | undefined)[] = []): string | null {
  const seen = new Map<number, number>();
  for (const e of reply.evaluations) seen.set(e.option, (seen.get(e.option) ?? 0) + 1);
  const wanted = Array.from({ length: count }, (_, k) => k + 1);
  const missing = wanted.filter((n) => !seen.has(n));
  const repeated = [...seen].filter(([, times]) => times > 1).map(([n]) => n);
  const unknown = [...seen.keys()].filter((n) => !wanted.includes(n));
  if (missing.length || repeated.length || unknown.length) {
    const parts = [
      missing.length ? `missing: ${missing.join(", ")}` : "",
      repeated.length ? `given more than once: ${repeated.join(", ")}` : "",
      unknown.length ? `not an option number: ${unknown.join(", ")}` : "",
    ].filter(Boolean);
    return `Return one evaluation for each option number from 1 to ${count}, each exactly once (${parts.join("; ")}).`;
  }
  for (const e of reply.evaluations) {
    for (const lens of LENS_IDS) {
      const v = e[lens];
      if (!Number.isInteger(v) || v < 1 || v > LENS_MAX) return `Option ${e.option}: ${lens} is ${v}. Every score must be a whole number from 1 to ${LENS_MAX}.`;
    }
    if (contrarian && (!Number.isInteger(e.generic_penalty) || e.generic_penalty < 0 || e.generic_penalty > PENALTY_MAX)) {
      return `Option ${e.option}: generic_penalty is ${e.generic_penalty}. It must be a whole number from 0 to ${PENALTY_MAX}.`;
    }
  }
  for (const e of [...reply.evaluations].sort((a, b) => a.option - b.option)) {
    const verdict = e.verdict.trim();
    if (sentences(verdict) < 2 || words(verdict) < VERDICT_MIN_WORDS) return `Option ${e.option}: the verdict "${verdict.slice(0, 80)}" is too short. Write two full sentences (at least ${VERDICT_MIN_WORDS} words) in your own voice about this idea's own features, and say whether you are in or out.`;
    const suggestion = (e.suggestion ?? "").trim();
    if (words(suggestion) < SUGGESTION_MIN_WORDS) return `Option ${e.option}: the suggestion "${suggestion.slice(0, 80)}" is too short. Name one concrete change to the product (a part, a price, a material, a feature to add, cut or swap) that would raise your lowest score by 2 or more, in one sentence starting with a verb.`;
    if (!e.question.trim().endsWith("?")) return `Option ${e.option}: the question "${e.question.trim().slice(0, 80)}" is not a question. Ask one tough question the seller must answer, ending with a question mark.`;
    const index = novelty[e.option - 1];
    if (contrarian && typeof index === "number" && index <= GENERIC_INDEX && e.generic_penalty === 0) return `Option ${e.option} has a measured novelty index of ${Math.round(index)} of 100, inside the baseline cluster (${GENERIC_INDEX} or below), but your generic_penalty is 0. Take points off: about 6 to 10 for an idea this close to the obvious answer, and name the existing product it resembles.`;
  }
  return null;
}

const said = (t: string) => t.replace(/\s+/g, " ").trim() || "(no reason given)";

/**
 * A checked reply as stored evaluations, in option order. Only the Contrarian can take points
 * off: every other Shark's generic_penalty is set to 0 whatever the model returned.
 */
export function toEvaluations(sharkId: string, reply: SharkReply, optionIds: string[]): SharkEvaluation[] {
  const contrarian = sharkId === CONTRARIAN_ID;
  return [...reply.evaluations]
    .sort((a, b) => a.option - b.option)
    .filter((e) => optionIds[e.option - 1] !== undefined)
    .map((e) => ({
      shark_id: sharkId,
      idea_id: optionIds[e.option - 1],
      scores: Object.fromEntries(LENS_IDS.map((l) => [l, clamp(Math.round(e[l]), 1, LENS_MAX)])) as Record<LensId, number>,
      why: Object.fromEntries(LENS_IDS.map((l) => [l, said(e[`${l}_why`])])) as Record<LensId, string>,
      generic_penalty: contrarian ? clamp(Math.round(e.generic_penalty), 0, PENALTY_MAX) : 0,
      stance: e.stance,
      verdict: said(e.verdict),
      question: said(e.question),
      ...((e.suggestion ?? "").trim() ? { suggestion: said(e.suggestion!) } : {}),
    }));
}

// ---------- the ranking ----------

/**
 * One row per option, best first. Each lens is the average across the Sharks (one decimal), the
 * subtotal is the sum of those three averages (out of 30), and the total is the subtotal minus the
 * Contrarian's penalty, never below 0. Ties go to the smaller penalty, then to fewer "outs", then
 * to the order the Sharks saw the options in. Scores on any lens other than the three (as in
 * panels stored before the move to three lenses) are ignored.
 */
export function rankPanel(evaluations: SharkEvaluation[], optionIds: string[]): PanelRank[] {
  const rows = optionIds.map((id, order) => {
    const evs = evaluations.filter((e) => e.idea_id === id);
    const lens = Object.fromEntries(LENS_IDS.map((l) => [l, evs.length ? round1(evs.reduce((t, e) => t + (Number(e.scores[l]) || 0), 0) / evs.length) : 0])) as Record<LensId, number>;
    const subtotal = round1(LENS_IDS.reduce((t, l) => t + lens[l], 0));
    const penalty = clamp(evs.find((e) => e.shark_id === CONTRARIAN_ID)?.generic_penalty ?? 0, 0, PENALTY_MAX);
    const rank: PanelRank = { idea_id: id, lens, subtotal, penalty, total: Math.max(0, round1(subtotal - penalty)), ins: evs.filter((e) => e.stance === "in").length, outs: evs.filter((e) => e.stance === "out").length };
    return { rank, order };
  });
  rows.sort((a, b) => b.rank.total - a.rank.total || a.rank.penalty - b.rank.penalty || a.rank.outs - b.rank.outs || a.order - b.order);
  return rows.map((r) => r.rank);
}

// ---------- the disagreements ----------

/**
 * Every (option, lens) where the highest and the lowest Shark are 3 or more points apart,
 * biggest gap first. When several Sharks share the highest or lowest score, the first on the
 * roster is named.
 */
export function findSplits(evaluations: SharkEvaluation[]): PanelSplit[] {
  const ideaOrder = [...new Set(evaluations.map((e) => e.idea_id))];
  const rosterOrder = (id: string) => (SHARK_IDS.indexOf(id) < 0 ? SHARK_IDS.length : SHARK_IDS.indexOf(id));
  const splits: PanelSplit[] = [];
  for (const ideaId of ideaOrder) {
    const evs = evaluations.filter((e) => e.idea_id === ideaId).sort((a, b) => rosterOrder(a.shark_id) - rosterOrder(b.shark_id));
    for (const lens of LENS_IDS) {
      let low = evs[0];
      let high = evs[0];
      for (const e of evs) {
        if (e.scores[lens] < low.scores[lens]) low = e;
        if (e.scores[lens] > high.scores[lens]) high = e;
      }
      const gap = high.scores[lens] - low.scores[lens];
      if (gap >= SPLIT_GAP) splits.push({ idea_id: ideaId, lens, low: { shark_id: low.shark_id, score: low.scores[lens] }, high: { shark_id: high.shark_id, score: high.scores[lens] }, gap });
    }
  }
  // Array.sort is stable, so equal gaps stay in option order, then lens order.
  return splits.sort((a, b) => b.gap - a.gap);
}

// ---------- the three call-outs ----------

/** All the call-outs need from the novelty measurement: each idea's index. Null when nothing is measured. */
export type MeasuredNovelty = { points: Record<string, { index: number } | undefined> } | null;

export const CALLOUT_INFO: Record<CalloutId, { label: string; how: string }> = {
  most_novel: { label: "Most novel", how: "The highest measured novelty index: the idea furthest from what the models suggest when asked plainly." },
  most_practical: { label: "Most practical", how: "The highest average of feasibility and viability: it can be built and the money works." },
  most_integrated: { label: "Most integrated", how: "The best-balanced idea: its weakest lens is higher than any other idea's weakest lens, so nothing is weak." },
};

/** The lens an idea is weakest on, and that lens's average. */
export function weakestLens(rank: PanelRank): { lens: LensId; value: number } {
  let lens = LENS_IDS[0];
  for (const l of LENS_IDS) if (rank.lens[l] < rank.lens[lens]) lens = l;
  return { lens, value: rank.lens[lens] };
}
/** The average of feasibility and viability, one decimal. */
export const practicality = (rank: PanelRank) => round1((rank.lens.feasibility + rank.lens.viability) / 2);

/**
 * Most novel, most practical and most integrated, worked out in code from the ranking and the
 * measured novelty. Never written by a model.
 * - most novel: the highest measured novelty index (left out when none of the ideas is measured);
 * - most practical: the highest average of feasibility and viability;
 * - most integrated: the highest lowest-lens average, so nothing about the idea is weak.
 * The baseline control is a yardstick, not a candidate, so it is left out unless it is the only
 * idea judged. Ties go to the idea ranked higher.
 */
export function calloutsFor(ranking: PanelRank[], novelty: MeasuredNovelty, controlId: string | null = null): PanelCallout[] {
  const kept = ranking.filter((r) => r.idea_id !== controlId);
  const rows = kept.length ? kept : ranking;
  if (!rows.length) return [];
  // `rows` is in ranked order. A tie goes to an idea not yet called out, so the three call-outs say
  // three things when the scores allow it; otherwise it keeps the higher-ranked idea.
  const used = new Set<string>();
  const best = (value: (r: PanelRank) => number | null): { idea_id: string; value: number } | null => {
    let top: { idea_id: string; value: number } | null = null;
    for (const r of rows) {
      const v = value(r);
      if (v === null || !Number.isFinite(v)) continue;
      if (!top || v > top.value || (v === top.value && used.has(top.idea_id) && !used.has(r.idea_id))) top = { idea_id: r.idea_id, value: v };
    }
    if (top) used.add(top.idea_id);
    return top;
  };
  const novel = best((r) => novelty?.points[r.idea_id]?.index ?? null);
  const practical = best(practicality)!;
  const integrated = best((r) => weakestLens(r).value)!;
  const out: PanelCallout[] = [];
  if (novel) out.push({ id: "most_novel", idea_id: novel.idea_id, value: Math.round(novel.value) });
  out.push({ id: "most_practical", ...practical }, { id: "most_integrated", ...integrated });
  return out;
}

/**
 * A stored panel, ready to show. Panels stored before the move to three lenses scored five
 * lenses out of 50: their extra scores are ignored and the ranking, the disagreements and the
 * call-outs are worked out again on the three lenses. A current panel comes back unchanged
 * (with its call-outs filled in if they are missing).
 */
export function upgradePanel(panel: PanelState, novelty: MeasuredNovelty): PanelState {
  if (panel.lens_count === LENS_IDS.length && Array.isArray(panel.callouts)) return panel;
  const evaluations = panel.evaluations.map((e) => ({
    shark_id: e.shark_id,
    idea_id: e.idea_id,
    scores: Object.fromEntries(LENS_IDS.map((l) => [l, clamp(Math.round(Number(e.scores?.[l]) || 1), 1, LENS_MAX)])) as Record<LensId, number>,
    why: Object.fromEntries(LENS_IDS.map((l) => [l, e.why?.[l] ?? "(no reason given)"])) as Record<LensId, string>,
    generic_penalty: e.generic_penalty ?? 0,
    stance: e.stance,
    verdict: e.verdict,
    question: e.question,
    ...(e.suggestion ? { suggestion: e.suggestion } : {}),
  }));
  const ranking = rankPanel(evaluations, panel.option_ids);
  const top = ranking[0]?.idea_id ?? panel.recommendation.idea_id;
  const same = top === panel.recommendation.idea_id;
  return {
    ...panel,
    evaluations,
    ranking,
    splits: findSplits(evaluations),
    callouts: calloutsFor(ranking, novelty, panel.control_id),
    lens_count: LENS_IDS.length,
    recommendation: same ? panel.recommendation : { idea_id: top, rationale: "This panel was judged on an earlier set of five lenses. It has been ranked again on desirability, viability and feasibility only, which changed the top idea. Judge again for a fresh recommendation." },
  };
}

/** The session's panel, ready to show (see upgradePanel), or null when the Sharks have not judged yet. */
export const readPanel = (s: Pick<TankSession, "panel" | "novelty">): PanelState | null => (s.panel ? upgradePanel(s.panel, s.novelty) : null);

/**
 * The three call-outs for a session, for any screen that wants them (the Plan screen, exports).
 * Each comes with the idea, its label, how it was worked out and the number behind it.
 */
export interface CalloutView {
  id: CalloutId;
  label: string;
  how: string;
  idea: Idea | null;
  idea_id: string;
  value: number;
  /** The number in words: "novelty index 86 of 100", "feasibility and viability average 7.4 of 10", "weakest lens: viability, 6.5 of 10". */
  reading: string;
}
export function panelCallouts(s: Pick<TankSession, "panel" | "novelty" | "ideas">): CalloutView[] {
  const panel = readPanel(s);
  if (!panel) return [];
  // Worked out afresh from the current novelty measurement, so the numbers match the rest of the
  // screen even when novelty was measured again after the Sharks judged. panel.callouts keeps the
  // call-outs as they stood at judging time.
  return calloutsFor(panel.ranking, s.novelty, panel.control_id).map((c) => {
    const rank = panel.ranking.find((r) => r.idea_id === c.idea_id);
    const reading =
      c.id === "most_novel"
        ? `novelty index ${c.value} of 100`
        : c.id === "most_practical"
          ? `feasibility and viability average ${c.value.toFixed(1)} of ${LENS_MAX}`
          : `weakest lens: ${rank ? lensLabel(weakestLens(rank).lens).toLowerCase() : "none"}, ${c.value.toFixed(1)} of ${LENS_MAX}`;
    return { id: c.id, ...CALLOUT_INFO[c.id], idea: s.ideas.find((i) => i.id === c.idea_id) ?? null, idea_id: c.idea_id, value: c.value, reading };
  });
}

/** The options where the panel is split on in or out (at least one Shark each way), most evenly split first. */
export function stanceSplits(ranking: PanelRank[]): PanelRank[] {
  return ranking.filter((r) => r.ins > 0 && r.outs > 0).sort((a, b) => Math.abs(a.ins - a.outs) - Math.abs(b.ins - b.outs));
}

// ---------- how far a run has got ----------
// The pipeline writes these events to the session as it goes, so the screen can show each
// Shark's state while it waits (and pick the run up again after a reload).

export const PANEL_EVENT = { started: "panel_started", shark: "panel_shark_done", judged: "panel_judged", failed: "panel_failed" } as const;
/** A run with no news for this long is treated as lost (the server was restarted, say). */
export const PANEL_STALE_MS = 15 * 60 * 1000;

export interface PanelProgress {
  running: boolean;
  run: string | null;
  started_at: string | null;
  option_count: number;
  /** Sharks whose verdicts are in, in the order they came back. */
  done: string[];
  /** All the Sharks are in and the recommendation is being written. */
  recommending: boolean;
}

export function panelProgress(s: Pick<TankSession, "events">, now: number = Date.now()): PanelProgress {
  const idle: PanelProgress = { running: false, run: null, started_at: null, option_count: 0, done: [], recommending: false };
  let start = -1;
  for (let k = s.events.length - 1; k >= 0; k--) {
    if (s.events[k].type === PANEL_EVENT.started) {
      start = k;
      break;
    }
  }
  if (start < 0) return idle;
  const first = s.events[start];
  const detail = (first.detail ?? {}) as { run?: string; option_ids?: string[] };
  const mine = s.events.slice(start + 1).filter((e) => ((e.detail ?? {}) as { run?: string }).run === detail.run);
  const done = mine.filter((e) => e.type === PANEL_EVENT.shark).map((e) => String((e.detail as { shark_id?: string }).shark_id));
  const ended = mine.some((e) => e.type === PANEL_EVENT.judged || e.type === PANEL_EVENT.failed);
  const last = mine.length ? mine[mine.length - 1].at : first.at;
  const stale = now - Date.parse(last) > PANEL_STALE_MS;
  return { running: !ended && !stale, run: detail.run ?? null, started_at: first.at, option_count: detail.option_ids?.length ?? 0, done, recommending: SHARK_IDS.every((id) => done.includes(id)) };
}
