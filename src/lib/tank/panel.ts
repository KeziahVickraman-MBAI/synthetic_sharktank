// Stage 6: the arithmetic of the Shark panel (BUILD.md section 5.7). Pure functions: which
// options are judged, checking and storing a Shark's reply, the ranking, the disagreements,
// and how far a run has got. No I/O, so it runs on the server, in the browser and in tests.
import type { z } from "zod";
import { TANK_SHARKS } from "../../../config/tank/sharks";
import { MAX_SHORTLIST, typicalBaseline } from "./actions";
import { UserError } from "./errors";
import { LENSES, LENS_IDS, LENS_MAX, shortlist, type Idea, type LensId, type PanelRank, type PanelSplit, type SharkEvalOutput, type SharkEvaluation, type TankSession } from "./types";

export const SHARK_IDS: string[] = TANK_SHARKS.map((s) => s.id);
/** The one Shark whose generic penalty counts. */
export const CONTRARIAN_ID: string = TANK_SHARKS.find((s) => s.contrarian)!.id;
/** Two Sharks this many points apart on one lens for one option is a split. */
export const SPLIT_GAP = 3;
export const PENALTY_MAX = 10;

export type SharkReply = z.infer<typeof SharkEvalOutput>;

const round1 = (v: number) => Math.round(v * 10) / 10;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const lensLabel = (id: LensId) => LENSES.find((l) => l.id === id)!.label;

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

/**
 * Checks beyond the schema, in words the model can act on: every option number exactly once,
 * every score from 1 to 10, and (for the Contrarian) a penalty from 0 to 10. Null when fine.
 */
export function checkSharkReply(reply: SharkReply, count: number, contrarian: boolean): string | null {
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
      drucker_source: e.drucker_source,
      boden_level: e.boden_level,
      generic_penalty: contrarian ? clamp(Math.round(e.generic_penalty), 0, PENALTY_MAX) : 0,
      stance: e.stance,
      verdict: said(e.verdict),
      question: said(e.question),
    }));
}

// ---------- the ranking ----------

/**
 * One row per option, best first. Each lens is the average across the Sharks (one decimal), the
 * subtotal is the sum of those five averages (out of 50), and the total is the subtotal minus the
 * Contrarian's penalty, never below 0. Ties go to the higher novelty average, then to fewer "outs",
 * then to the order the Sharks saw the options in.
 */
export function rankPanel(evaluations: SharkEvaluation[], optionIds: string[]): PanelRank[] {
  const rows = optionIds.map((id, order) => {
    const evs = evaluations.filter((e) => e.idea_id === id);
    const lens = Object.fromEntries(LENS_IDS.map((l) => [l, evs.length ? round1(evs.reduce((t, e) => t + e.scores[l], 0) / evs.length) : 0])) as Record<LensId, number>;
    const subtotal = round1(LENS_IDS.reduce((t, l) => t + lens[l], 0));
    const penalty = clamp(evs.find((e) => e.shark_id === CONTRARIAN_ID)?.generic_penalty ?? 0, 0, PENALTY_MAX);
    const rank: PanelRank = { idea_id: id, lens, subtotal, penalty, total: Math.max(0, round1(subtotal - penalty)), ins: evs.filter((e) => e.stance === "in").length, outs: evs.filter((e) => e.stance === "out").length };
    return { rank, order };
  });
  rows.sort((a, b) => b.rank.total - a.rank.total || b.rank.lens.novelty - a.rank.lens.novelty || a.rank.outs - b.rank.outs || a.order - b.order);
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
