// Direct AI chat is compared with the same baseline, without product data or product scoring.
import "server-only";
import { AskOutput, MAX_ASK_RUNS, MAX_QUESTION, SAMPLE_ANSWERS, baselineKey } from "./ask";
import { UserError } from "./errors";
import { callModel } from "./llm";
import { measureNovelty } from "./noveltyServer";
import { newId, getTank, logTankEvent, mutateTank } from "./store";
import { askModelLabel, isAskModel, type AskRun, type TankSession } from "./types";
export async function runAsk(id: string, model: unknown, question: unknown): Promise<TankSession> {
  if (!isAskModel(model)) throw new UserError("Choose Claude or GPT.");
  const q = typeof question === "string" ? question.trim() : "";
  if (q.length < 5 || q.length > MAX_QUESTION) throw new UserError(`Write a question between 5 and ${MAX_QUESTION} characters.`);
  const s = await getTank(id);
  const res = await callModel({ sessionId: id, mode: s.mode, provider: model, stage: "ask:plain", promptId: "tank_ask", vars: { question: q }, schema: AskOutput, demo: () => ({ ideas: SAMPLE_ANSWERS.map(({name,pitch,description,form}) => ({name,pitch,description,form})) }) });
  const run: AskRun = { id: newId("ask"), at: new Date().toISOString(), model, served_model: res.model, question: q, demo: res.demo, baseline_key: baselineKey(s), engine: null, note: null, ideas: res.data.ideas.map(a => ({ ...a, x: null })) };
  await mutateTank(id, now => {
    now.ask = [...(now.ask ?? []), run].slice(-MAX_ASK_RUNS);
    logTankEvent(now, "ask_plotted", { model: askModelLabel(model), demo: res.demo, ideas: run.ideas.length });
  });
  return measureNovelty(id);
}
