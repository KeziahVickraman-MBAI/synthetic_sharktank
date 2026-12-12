import "server-only";
import { z } from "zod";
import { askText } from "./ask";
import { callModel, pickProvider } from "./llm";
import { askNeeding, askPracticalityKey, estimateFor, matrixMovement, practicalityKey, sampleAskPracticality, samplePracticality } from "./practicality";
import { getTank, mutateTank, logTankEvent } from "./store";
import { ideaText } from "./types";
const Output = z.object({ estimates: z.array(z.object({ id: z.string(), score: z.number().int().min(0).max(100), reason: z.string().min(1).max(400) })) });
const active = new Map<string, Promise<Awaited<ReturnType<typeof getTank>>>>();
/**
 * One batch: the board's ideas AND the direct AI chat answers that have no estimate yet, scored by the
 * same model with the same prompt in the same call, so both sit on one comparable practicality axis.
 */
export function estimatePracticality(id: string) {
  const pending = active.get(id);
  if (pending) return pending;
  const task = (async () => {
    const s = await getTank(id);
    const ideas = s.ideas.filter(i => !estimateFor(s, i));
    const asks = askNeeding(s);
    if (!ideas.length && !asks.length) return s;
    const inputs = new Map([...ideas.map(i => [i.id, practicalityKey(s, i)] as const), ...asks.map(a => [a.id, askPracticalityKey(s, a.answer)] as const)]);
    const rows = [
      ...ideas.map(i => ({ id: i.id, text: ideaText(i), dimensions: i.dimensions, materials: i.materials })),
      ...asks.map(a => ({ id: a.id, text: askText(a.answer), dimensions: null, materials: null })),
    ];
    const res = await callModel({ sessionId: id, mode: s.mode, provider: await pickProvider(s.mode), stage: "practicality", promptId: "tank_practicality", effort: "low", maxAttempts: 1, deadline: Date.now() + 25_000, minAttemptMs: 1000,
      vars: { brief: JSON.stringify({ brief: s.brief, profile: s.profile }), ideas: JSON.stringify(rows) }, schema: Output,
      check: d => d.estimates.length === rows.length && new Set(d.estimates.map(e => e.id)).size === rows.length && d.estimates.every(e => inputs.has(e.id)) ? null : "Return exactly one estimate per supplied ID.",
      demo: () => ({ estimates: [...ideas.map(i => ({ id: i.id, ...samplePracticality(i) })), ...asks.map(a => ({ id: a.id, ...sampleAskPracticality(a.answer) }))] }),
      meta: { ideas: ideas.length, chat_answers: asks.length },
    });
    return mutateTank(id, now => {
      const at = new Date().toISOString();
      for (const e of res.data.estimates) {
        const estimate = (input: string) => ({ score: e.score, reason: e.reason, input, model: res.model, sample: res.demo, at });
        const ask = e.id.match(/^ask:(.+):(\d+)$/);
        if (ask) {
          const answer = now.ask?.find(r => r.id === ask[1])?.ideas[Number(ask[2])];
          if (answer && askPracticalityKey(now, answer) === inputs.get(e.id)) answer.practicality = estimate(inputs.get(e.id)!);
          continue;
        }
        const idea = now.ideas.find(i => i.id === e.id);
        if (idea && practicalityKey(now, idea) === inputs.get(e.id)) idea.practicality = estimate(inputs.get(e.id)!);
      }
      logTankEvent(now, "practicality_estimated", { model: res.model, sample: res.demo, estimates: res.data.estimates });
      if (now.panel) logTankEvent(now, "practicality_moved", { scale: "0–100", formula: "(viability + feasibility) / 2 × 10", ideas: matrixMovement(now) });
    });
  })().finally(() => active.delete(id));
  active.set(id, task);
  return task;
}
