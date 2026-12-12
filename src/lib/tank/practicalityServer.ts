import "server-only";
import { z } from "zod";
import { callModel, pickProvider } from "./llm";
import { estimateFor, matrixMovement, practicalityKey, samplePracticality } from "./practicality";
import { getTank, mutateTank, logTankEvent } from "./store";
import { ideaText } from "./types";
const Output = z.object({ estimates: z.array(z.object({ id: z.string(), score: z.number().int().min(0).max(100), reason: z.string().min(1).max(400) })) });
const active = new Map<string, Promise<Awaited<ReturnType<typeof getTank>>>>();
export function estimatePracticality(id: string) {
  const pending = active.get(id);
  if (pending) return pending;
  const task = (async () => {
    const s = await getTank(id);
    const ideas = s.ideas.filter(i => !estimateFor(s, i));
    if (!ideas.length) return s;
    const inputs = new Map(ideas.map(i => [i.id, practicalityKey(s, i)]));
    const res = await callModel({ sessionId: id, mode: s.mode, provider: await pickProvider(s.mode), stage: "practicality", promptId: "tank_practicality", effort: "low", maxAttempts: 1, deadline: Date.now() + 25_000, minAttemptMs: 1000,
      vars: { brief: JSON.stringify({ brief: s.brief, profile: s.profile }), ideas: JSON.stringify(ideas.map(i => ({ id: i.id, text: ideaText(i), dimensions: i.dimensions, materials: i.materials }))) }, schema: Output,
      check: d => d.estimates.length === ideas.length && new Set(d.estimates.map(e => e.id)).size === ideas.length && d.estimates.every(e => inputs.has(e.id)) ? null : "Return exactly one estimate per supplied ID.",
      demo: () => ({ estimates: ideas.map(i => ({ id: i.id, ...samplePracticality(i) })) }),
    });
    return mutateTank(id, now => {
      const at = new Date().toISOString();
      for (const e of res.data.estimates) {
        const idea = now.ideas.find(i => i.id === e.id);
        if (idea && practicalityKey(now, idea) === inputs.get(e.id)) idea.practicality = { score: e.score, reason: e.reason, input: inputs.get(e.id)!, model: res.model, sample: res.demo, at };
      }
      logTankEvent(now, "practicality_estimated", { model: res.model, sample: res.demo, estimates: res.data.estimates });
      if (now.panel) logTankEvent(now, "practicality_moved", { scale: "0–100", formula: "(viability + feasibility) / 2 × 10", ideas: matrixMovement(now) });
    });
  })().finally(() => active.delete(id));
  active.set(id, task);
  return task;
}
