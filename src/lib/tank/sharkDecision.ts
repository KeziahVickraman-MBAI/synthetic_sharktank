// The Sharks decision screen leads with one idea and its main concern. Pure: safe in the browser
// and in tests.
//   mainConcern   the idea's weakest lens (label and average), the harshest Shark on it and why,
//                 and the biggest disagreement on the idea, if any
//   judgedVersion the version the Sharks judged, the current one, and whether it was reworked since
import { lensLabel, weakestLens } from "./panel";
import { versionAt, versionOf } from "./rework";
import type { Idea, LensId, PanelSplit, PanelState } from "./types";

export interface MainConcern {
  lens: LensId;
  label: string;
  /** The four Sharks' average on that lens, out of 10. */
  average: number;
  /** The Shark that scored the lens lowest, with its reason. Null when no verdict is stored. */
  harshest: { shark_id: string; score: number; why: string } | null;
  /** The biggest gap between two Sharks on this idea (splits are stored biggest first). */
  split: PanelSplit | null;
}

export function mainConcern(panel: PanelState, ideaId: string): MainConcern | null {
  const rank = panel.ranking.find((r) => r.idea_id === ideaId);
  if (!rank) return null;
  const { lens, value } = weakestLens(rank);
  const evals = panel.evaluations.filter((e) => e.idea_id === ideaId);
  const worst = evals.reduce<(typeof evals)[number] | null>((lo, e) => (!lo || e.scores[lens] < lo.scores[lens] ? e : lo), null);
  return {
    lens,
    label: lensLabel(lens),
    average: value,
    harshest: worst ? { shark_id: worst.shark_id, score: worst.scores[lens], why: worst.why[lens] } : null,
    split: panel.splits.find((x) => x.idea_id === ideaId) ?? null,
  };
}

export interface JudgedVersion {
  /** The version the Sharks saw (1 = first). */
  judged: number;
  /** The version now. */
  current: number;
  /** A newer version exists than the one judged. */
  reworked: boolean;
}

export function judgedVersion(idea: Idea, panel: Pick<PanelState, "created_at">): JudgedVersion {
  const judged = versionAt(idea, panel.created_at);
  const current = versionOf(idea);
  return { judged, current, reworked: current > judged };
}
