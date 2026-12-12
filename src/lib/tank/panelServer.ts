// Stage 6: the Shark panel pipeline. Server-side only.
// One model call per Shark (persona from the knowledge graph, the three lenses, the brief, the
// options with no word of who wrote them), then the ranking, the splits and the three call-outs
// in plain code (panel.ts), then one call for the recommendation paragraph. The slow calls happen outside mutateTank;
// the result is applied inside it.
import "server-only";
import { matrixMovement } from "./practicality";
import { TANK_SHARKS } from "../../../config/tank/sharks";
import { frameworksText } from "../../../config/tank/frameworks";
import { UserError } from "./errors";
import { briefText } from "./brief";
import { demoRecommendation, demoSharkReply } from "./demo/panel";
import { ideaPromptText } from "./ideas";
import { callModel, liveProviders, openLaneIsLocal, pickProvider, TankLLMError } from "./llm";
import { QUICK } from "./speed";
import { lastRoundText } from "./lastRound";
import { CALLOUT_INFO, CONTRARIAN_ID, PANEL_EVENT, calloutsFor, checkSharkReply, findSplits, lensLabel, panelOptions, rankPanel, toEvaluations } from "./panel";
import { personaText } from "./sharks";
import { clusterLabel, readIdea } from "./ideaReading";
import { recordText } from "./sharkCases";
import { getTank, logTankEvent, mutateTank, newId } from "./store";
import { baselineIdeas, LENS_IDS, PROVIDERS, type ProviderId, RecommendationOutput, SharkEvalOutput, TOTAL_MAX, type Idea, type PanelCallout, type PanelRank, type PanelSplit, type PanelState, type SharkEvaluation, type TankSession } from "./types";

const PENALTY_RULE = {
  other: "generic_penalty: you are not the Contrarian. Always return 0.",
  contrarian:
    'generic_penalty (0 to 10) is your job: points taken off the panel\'s total for being generic or close to the baseline. Use the measured evidence in the user message. Give 0 to an idea that sits far from the baseline (novelty index about 70 or more) and that you cannot name an existing product for; 3 to 5 to a familiar product with one twist; 8 to 10 to something that already exists or sits inside the baseline cluster. Your three scores must reflect the same view. Your verdict must name the existing product the idea most resembles, in the words "Resembles ...", or say "Nothing I can name" when nothing does.',
};

/** The measured novelty, shown to the Contrarian only. Names of ideas being judged are left out of the cluster description, so no option is revealed as a baseline idea. */
export function evidenceText(s: TankSession, options: Idea[]): string {
  const judged = new Set(options.map((i) => i.id));
  const names = baselineIdeas(s).filter((i) => !judged.has(i.id)).map((i) => i.name);
  const nov = s.novelty;
  const lines = [
    "MEASURED EVIDENCE (shown to you only).",
    `The baseline cluster is what AI models suggest for this brief when asked plainly, with no push away from the obvious${names.length ? `: ${names.join(", ")}` : ""}.`,
  ];
  if (!nov) return [...lines, "The options have not been measured yet. Judge how generic each one is from its content."].join("\n");
  lines.push(`Novelty index: 0 to 100, how far an idea sits from the centre of that cluster. A typical baseline idea scores about 20 and sits ${nov.baseline_radius.toFixed(3)} from the centre.`);
  options.forEach((idea, k) => {
    const p = nov.points[idea.id];
    lines.push(p ? `Option ${k + 1} (${idea.name}): novelty index ${Math.round(p.index)} of 100, distance ${p.dist.toFixed(3)} from the baseline centre.` : `Option ${k + 1} (${idea.name}): not measured yet.`);
  });
  return lines.join("\n");
}

const optionsText = (options: Idea[]) => options.map((idea, k) => `OPTION ${k + 1}\n${ideaPromptText(idea)}`).join("\n\n");

function recommendVars(s: TankSession, ranking: PanelRank[], evaluations: SharkEvaluation[], splits: PanelSplit[], callouts: PanelCallout[], controlId: string | null): Record<string, string> {
  const nameOf = (id: string) => s.ideas.find((i) => i.id === id)?.name ?? id;
  const shark = (id: string) => TANK_SHARKS.find((x) => x.id === id)?.name ?? id;
  const tag = (id: string) => (id === controlId ? " [BASELINE CONTROL]" : "");
  return {
    brief: briefText(s.brief!),
    ranking: ranking
      .map((r, k) => `${k + 1}. ${nameOf(r.idea_id)}${tag(r.idea_id)}: total ${r.total} of ${TOTAL_MAX} (${LENS_IDS.map((l) => `${lensLabel(l).toLowerCase()} ${r.lens[l]}`).join(", ")}; Contrarian's penalty ${r.penalty}; ${r.ins} in, ${r.outs} out)`)
      .join("\n"),
    verdicts: ranking
      .slice(0, 2)
      .map((r) => `${nameOf(r.idea_id)}${tag(r.idea_id)}\n${evaluations.filter((e) => e.idea_id === r.idea_id).map((e) => `- ${shark(e.shark_id)} (${e.stance}): ${e.verdict} Question: ${e.question}`).join("\n")}`)
      .join("\n\n"),
    disagreements: splits.length
      ? splits
          .slice(0, 5)
          .map((x) => `- ${lensLabel(x.lens)} of ${nameOf(x.idea_id)}: ${shark(x.low.shark_id)} ${x.low.score}, ${shark(x.high.shark_id)} ${x.high.score}`)
          .join("\n")
      : "- None of 3 points or more.",
    callouts: callouts.map((c) => `- ${CALLOUT_INFO[c.id].label}: ${nameOf(c.idea_id)}`).join("\n"),
    top_name: nameOf(ranking[0].idea_id),
    honesty:
      ranking[0].idea_id === controlId
        ? "IMPORTANT: the top-ranked option is the BASELINE CONTROL, an obvious idea included as a yardstick. Say so plainly in the first sentence: the platform ideas did not beat the baseline this time. Then say what the seller should do next."
        : "",
  };
}

/**
 * The panel's time budget: the whole run ends within 45 seconds. The four Sharks answer at once
 * and must be in by SHARKS_MS; the recommendation is asked only when at least MIN_RECOMMEND_MS is
 * left before RECOMMEND_MS. A Shark that runs out of time gets its sample verdict (the screen
 * says which); the recommendation, a paragraph written from the scores. So a slow model costs
 * some live verdicts, never the whole panel, and never more than 45 seconds. On the GLM and Kimi
 * lanes these calls ask for effort "low", which also switches off the model's thinking pass
 * (config/tank/openModels.ts), so GLM and Kimi write their scorecards straight away.
 */
export const PANEL_BUDGET = { SHARKS_MS: 36_000, RECOMMEND_MS: 44_000, MIN_RECOMMEND_MS: 8_000, MIN_RETRY_MS: 12_000 } as const;

/** Run `work` over the items, at most `limit` at a time, keeping the order of the results. */
async function mapLimit<T, R>(items: T[], limit: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const k = next++;
        out[k] = await work(items[k]);
      }
    }),
  );
  return out;
}

// One run per session at a time: a second request while the Sharks are judging gets the same result.
const g = globalThis as typeof globalThis & { __tankPanelRuns?: Map<string, Promise<TankSession>> };
const runs = (g.__tankPanelRuns ??= new Map());

/**
 * Who judges: "sample" gives the scripted verdicts (no model); a lane id asks that model; nothing
 * means the session's default (sample in a sample run, otherwise the first connected lane).
 */
export type PanelJudge = ProviderId | "sample";
export const isPanelJudge = (v: unknown): v is PanelJudge => v === "sample" || PROVIDERS.some((p) => p.id === v);

export interface PanelRunOptions {
  control?: boolean;
  force?: boolean;
  judge?: PanelJudge;
}

export function runPanel(id: string, opts: PanelRunOptions = {}): Promise<TankSession> {
  const inFlight = runs.get(id);
  if (inFlight) return inFlight;
  const run = judge(id, opts).finally(() => runs.delete(id));
  runs.set(id, run);
  return run;
}

async function judge(id: string, opts: PanelRunOptions): Promise<TankSession> {
  const s = await getTank(id);
  if (s.panel && !opts.force) return s;
  if (!s.brief) throw new UserError("Confirm your brief first.");
  const { options, control } = panelOptions(s, opts.control !== false);
  const optionIds = options.map((i) => i.id);
  // The owner may pick the judging model on the Sharks screen, whatever mode the ideas were made in.
  const mode: TankSession["mode"] = opts.judge === "sample" ? "demo" : opts.judge ? "live" : s.mode;
  let provider: ProviderId;
  if (opts.judge && opts.judge !== "sample") {
    if (!(await liveProviders()).includes(opts.judge)) throw new TankLLMError(`${PROVIDERS.find((p) => p.id === opts.judge)?.label ?? opts.judge} is not connected. Choose another model, or sample verdicts.`);
    provider = opts.judge;
  } else provider = await pickProvider(mode);
  const runId = newId("panel");
  await mutateTank(id, (t) => logTankEvent(t, PANEL_EVENT.started, { run: runId, option_ids: optionIds, control_id: control?.id ?? null, provider, forced: !!opts.force }));

  const started = Date.now();
  try {
    const shared = { frameworks: frameworksText(), brief: briefText(s.brief), options: optionsText(options), count: String(options.length) };
    const evidence = evidenceText(s, options);
    // Each Shark's rules and the cases from its own book most like these options ("Your record", tank_shark v2.1).
    const cluster = clusterLabel(baselineIdeas(s).map((i) => i.name));
    const readings = options.map((i) => readIdea(i, s, cluster));
    const novelty = options.map((i) => s.novelty?.points[i.id]?.index ?? null);
    // Cloud lanes (the Hugging Face router included) take the four calls at once. Only a GLM or
    // Kimi lane pointed at a server on this computer answers one at a time, so there the calls are
    // sent in turn and none of them times out waiting in its queue.
    const oneAtATime = (provider === "glm" || provider === "kimi") && mode !== "demo" && openLaneIsLocal();
    const replies = await mapLimit([...TANK_SHARKS], oneAtATime ? 1 : TANK_SHARKS.length, async (shark) => {
      const contrarian = shark.id === CONTRARIAN_ID;
      const ask = (m: TankSession["mode"]) => callModel({
        sessionId: id,
        mode: m,
        provider,
        stage: `panel:${shark.id}`,
        promptId: "tank_shark",
        vars: { ...shared, shark_name: shark.name, shark_role: shark.role, modelled_on: shark.modelled_on.join(" and "), persona: personaText(shark.id), record: recordText(shark.id, readings), home_lenses: shark.home.map(lensLabel).join(" and "), penalty_rule: contrarian ? PENALTY_RULE.contrarian : PENALTY_RULE.other, evidence: contrarian ? evidence : "", last_round: lastRoundText(s, shark.id, options) },
        schema: SharkEvalOutput,
        check: (d) => checkSharkReply(d, options.length, contrarian, contrarian ? novelty : []),
        demo: () => demoSharkReply(s, shark.id, options),
        meta: { shark: shark.id, options: optionIds, run: runId },
        effort: QUICK, // four scorecards at once: quick and steady beats long deliberation
        // Every Shark shares one budget: on a local model, which answers in turn, the late ones fall back.
        deadline: started + PANEL_BUDGET.SHARKS_MS,
        minAttemptMs: PANEL_BUDGET.MIN_RETRY_MS, // a retry only when it can still finish
      });
      let res: Awaited<ReturnType<typeof ask>>;
      let fallback = false;
      try {
        res = await ask(mode);
      } catch (e) {
        // A model reply that still fails the checks after its retry (common on small local models)
        // costs that one Shark its live verdict, not the whole panel: it falls back to the sample
        // verdict built from the same record, and the screen says so.
        if (!(e instanceof TankLLMError) || mode === "demo") throw e;
        res = await ask("demo");
        fallback = true;
      }
      await mutateTank(id, (t) => logTankEvent(t, PANEL_EVENT.shark, { run: runId, shark_id: shark.id, ms: res.latency_ms, model: res.model, fallback }));
      return { shark, res, fallback };
    });

    const evaluations = replies.flatMap(({ shark, res }) => toEvaluations(shark.id, res.data, optionIds));
    const ranking = rankPanel(evaluations, optionIds);
    const splits = findSplits(evaluations);
    const controlId = control?.id ?? null;
    const callouts = calloutsFor(ranking, s.novelty, controlId);

    const askRec = (m: TankSession["mode"]) =>
      callModel({
        sessionId: id,
        mode: m,
        provider,
        stage: "panel:recommend",
        promptId: "tank_recommend",
        vars: recommendVars(s, ranking, evaluations, splits, callouts, controlId),
        schema: RecommendationOutput,
        check: (d) => (d.rationale.trim().length >= 40 ? null : "Write the full paragraph: 3 to 5 sentences."),
        demo: () => demoRecommendation(s, { ranking, evaluations, splits, controlId }),
        meta: { top: ranking[0].idea_id, run: runId },
        effort: QUICK,
        deadline: started + PANEL_BUDGET.RECOMMEND_MS,
        minAttemptMs: PANEL_BUDGET.MIN_RECOMMEND_MS,
      });
    let rec: Awaited<ReturnType<typeof askRec>>;
    let recFallback = false;
    try {
      rec = await askRec(mode);
    } catch (e) {
      // Out of time or a failed reply: the code-written paragraph, from the same ranking and verdicts.
      if (!(e instanceof TankLLMError) || mode === "demo") throw e;
      rec = await askRec("demo");
      recFallback = true;
    }

    const demo = replies.every((r) => r.res.demo);
    const panel: PanelState = {
      option_ids: optionIds,
      control_id: controlId,
      evaluations,
      ranking,
      splits,
      callouts,
      lens_count: LENS_IDS.length,
      // The code decides which idea is recommended; the model only explains it.
      recommendation: { idea_id: ranking[0].idea_id, rationale: rec.data.rationale.replace(/\s+/g, " ").trim() },
      provider: demo ? null : provider,
      model: [...new Set(replies.map((r) => r.res.model))].join(", "),
      demo,
      sample_sharks: replies.filter((r) => r.fallback).map((r) => r.shark.id),
      ...(recFallback ? { sample_recommendation: true } : {}),
      created_at: new Date().toISOString(),
    };
    return await mutateTank(id, (t) => {
      const replaced = !!t.panel;
      t.panel = panel;
      logTankEvent(t, "practicality_moved", { scale: "0–100", formula: "(viability + feasibility) / 2 × 10", ideas: matrixMovement(t) });
      // A new panel means the earlier choice was made against verdicts that no longer exist.
      const cleared = !!t.winner;
      t.winner = null;
      t.prompt_versions_used.tank_shark = replies[0].res.prompt_version;
      t.prompt_versions_used.tank_recommend = rec.prompt_version;
      logTankEvent(t, PANEL_EVENT.judged, { run: runId, replaced, winner_cleared: cleared, demo, model: panel.model, ranking: ranking.map((r) => ({ idea_id: r.idea_id, total: r.total, penalty: r.penalty })), splits: splits.length, callouts, recommended: ranking[0].idea_id });
    });
  } catch (err) {
    await mutateTank(id, (t) => logTankEvent(t, PANEL_EVENT.failed, { run: runId, error: err instanceof Error ? err.message : String(err) })).catch(() => {});
    throw err;
  }
}
