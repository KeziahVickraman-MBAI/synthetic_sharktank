// "Compare GLM and Kimi": the GLM and Kimi lanes answer exactly the same jobs (the same brief, industries,
// what-if, persona and forced distant analogies, at the same temperature), and each model's ideas
// are measured on their own. This file is the pure part: which jobs, and the numbers. The model calls
// and the embedding are in openCompareServer.ts. The ideas are NOT added to the board: they are a
// measurement, kept in session.open_compare, and every call is in the run log.
import { OPEN_MODEL_IDS, TEMPERATURE, openModelInfo, type OpenModelId } from "../../../config/tank/openModels";
import type { Industry } from "../../../config/tank/industries";
import { areaIdeasJob, pickIndustries, planIndustries, seededRng, shownIndustries, type BoardJob } from "./ideaBoard";
import { centroid, cosineDistance, meanPairwiseDistance, noveltyIndex, type Vec } from "./novelty";
import type { OpenCompare, OpenCompareRun, TankSession } from "./types";

/** At most this many industries are compared, so a comparison stays a few calls per model. */
export const COMPARE_INDUSTRIES = 4;

export interface CompareJob {
  industry: Industry;
  job: BoardJob;
}

/**
 * The jobs both models get: one per industry on the board (or, before the board exists, the ones
 * it would show), three ideas each with forced distant domains. Planned once, so both models see
 * the identical prompt. The stage is "compare:area" so the run log keeps them apart from the board.
 */
export function compareJobs(s: TankSession, seed = `${s.id}:compare:${s.events.length}`): CompareJob[] {
  if (!s.brief) return [];
  const shown = shownIndustries(s);
  const industries = (shown.length ? shown : pickIndustries(s.brief, { example: s.mode === "demo" && s.example })).slice(0, COMPARE_INDUSTRIES);
  // Planned for one lane (GLM's), then sent unchanged to both lanes, so the prompts are identical.
  const plans = planIndustries(s, industries, ["glm"], seededRng(seed));
  return plans.flatMap((plan) =>
    plan.slots.map((slot) => {
      const job = areaIdeasJob(s, plan.industry, slot);
      return { industry: plan.industry, job: { ...job, stage: "compare:area", meta: { ...job.meta, compare: true } } };
    }),
  );
}

const unit = (v: Vec) => {
  const len = Math.sqrt(v.reduce((t, x) => t + x * x, 0));
  return len > 1e-12 ? v.map((x) => x / len) : v.map(() => 0);
};
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const round4 = (x: number | null) => (x === null || !Number.isFinite(x) ? null : Math.round(x * 10000) / 10000);

/**
 * Each model's numbers, all from vectors made in ONE embedding pass (so they are comparable):
 * diversity = mean pairwise cosine distance among the model's own ideas; mean_dist = mean distance
 * from the centre of the obvious answers; mean_index = the board's 0-100 novelty index on that same yardstick.
 */
export function compareStats(models: { vectors: Vec[] }[], baseline: Vec[]): { n: number; diversity: number | null; mean_dist: number | null; mean_index: number | null }[] {
  const base = baseline.map(unit);
  const centre = base.length ? centroid(base) : null;
  const radius = centre ? (mean(base.map((v) => cosineDistance(v, centre))) ?? 0) : 0;
  return models.map(({ vectors }) => {
    const vs = vectors.map(unit);
    const dists = centre ? vs.map((v) => cosineDistance(v, centre)) : [];
    return {
      n: vs.length,
      diversity: vs.length >= 2 ? round4(meanPairwiseDistance(vs)) : null,
      mean_dist: centre && vs.length ? round4(mean(dists)) : null,
      mean_index: centre && vs.length ? Math.round(mean(dists.map((d) => noveltyIndex(d, radius)))!) : null,
    };
  });
}

/** Which model came out more varied, in one plain sentence, or null when it cannot be said. */
export function compareVerdict(c: OpenCompare): string | null {
  const [a, b] = c.runs;
  if (!a || !b || a.diversity === null || b.diversity === null) return null;
  if (c.demo) return "Sample run: both models gave the scripted answer, so their numbers match. Add HF_TOKEN for a real comparison.";
  const name = (r: OpenCompareRun) => openModelInfo(r.model).label;
  const gap = Math.abs(a.diversity - b.diversity);
  if (gap < 0.01) return `${name(a)} and ${name(b)} were about equally varied on this brief.`;
  const [hi, lo] = a.diversity > b.diversity ? [a, b] : [b, a];
  return `${name(hi)}'s ideas were more varied than ${name(lo)}'s on this brief (${hi.diversity!.toFixed(3)} against ${lo.diversity!.toFixed(3)}).`;
}

/** Write a finished comparison into the session, with one log event naming both models. */
export function applyOpenCompare(s: TankSession, c: OpenCompare): void {
  s.open_compare = c;
  s.events.push({
    at: c.at,
    type: "open_compared",
    detail: { models: c.runs.map((r) => ({ model: r.model, model_id: r.model_id, n: r.n, diversity: r.diversity, mean_index: r.mean_index, failed: r.failed })), engine: c.engine, industries: c.industries, jobs: c.jobs, temperature: c.temperature, demo: c.demo },
  });
}

export const COMPARE_TEMPERATURE = TEMPERATURE.ideas;
export const COMPARE_MODELS: readonly OpenModelId[] = OPEN_MODEL_IDS;
