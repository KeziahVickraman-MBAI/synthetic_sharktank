// "Compare both open-weight" on the server: run the same jobs on GLM and on Kimi (in parallel), embed
// every idea in one pass with the obvious answers, and measure each model. Server only.
import "server-only";
import { backendHealth, embedTexts } from "./backend";
import { callModel, openModelId } from "./llm";
import { lexicalEmbed, LEXICAL_ENGINE } from "./novelty";
import { COMPARE_MODELS, COMPARE_TEMPERATURE, compareJobs, compareStats } from "./openCompare";
import { baselineIdeas, ideaText, type OpenCompare, type OpenCompareRun, type TankSession } from "./types";
import { UserError } from "./errors";

type Reply = { name: string; pitch: string; description: string; form: string };

export async function runOpenCompare(s: TankSession): Promise<OpenCompare> {
  const jobs = compareJobs(s);
  if (!jobs.length) throw new UserError("Confirm the brief first: the comparison runs both models on it.");
  const demo = s.mode === "demo";

  const sides = await Promise.all(
    COMPARE_MODELS.map(async (model) => {
      const ideas: (Reply & { industry: string })[] = [];
      const errors: string[] = [];
      let served = "";
      await Promise.all(
        jobs.map(async ({ industry, job }) => {
          try {
            const res = await callModel({ sessionId: s.id, mode: s.mode, provider: "open", openModel: model, temperature: COMPARE_TEMPERATURE, ...job, meta: { ...job.meta, open_model: model } });
            served ||= res.model;
            for (const x of res.data.ideas) ideas.push({ name: x.name, pitch: x.pitch, description: x.description, form: x.form, industry: industry.name });
          } catch (e) {
            errors.push(e instanceof Error ? e.message : String(e));
          }
        }),
      );
      return { model, served: served || (demo ? "demo" : openModelId(model)), ideas, errors };
    }),
  );
  if (sides.every((x) => !x.ideas.length)) throw new UserError(sides.flatMap((x) => x.errors)[0] ?? "Neither model returned ideas. Try again.");

  // One embedding pass for everything, so both models are measured with the same ruler.
  const base = baselineIdeas(s);
  const texts = [...sides.flatMap((x) => x.ideas.map((i) => ideaText({ ...i, materials: [], dimensions: { length_mm: 0, width_mm: 0, height_mm: 0 }, analogy: null }))), ...base.map(ideaText)];
  let engine = LEXICAL_ENGINE;
  let vectors: number[][] | null = null;
  if (await backendHealth()) {
    const got = await embedTexts(texts);
    if (got && got.vectors.length === texts.length) {
      engine = got.engine;
      vectors = got.vectors;
    }
  }
  vectors ??= lexicalEmbed(texts);

  let at = 0;
  const groups = sides.map((x) => {
    const vs = vectors!.slice(at, at + x.ideas.length);
    at += x.ideas.length;
    return { vectors: vs };
  });
  const stats = compareStats(groups, vectors.slice(at));

  const runs: OpenCompareRun[] = sides.map((x, k) => ({
    model: x.model,
    model_id: x.served,
    ideas: x.ideas.map((i) => ({ name: i.name, pitch: i.pitch, industry: i.industry })),
    ...stats[k],
    failed: x.errors.length,
    error: x.errors[0] ?? null,
  }));
  const industries = [...new Map(jobs.map((j) => [j.industry.id, { id: j.industry.id, name: j.industry.name }])).values()];
  return { at: new Date().toISOString(), engine, demo, temperature: COMPARE_TEMPERATURE, industries, jobs: jobs.length, baseline_n: base.length, runs };
}
