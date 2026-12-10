// POST /api/tank/rework -> the updated TankSession. The rework loop (src/lib/tank/rework.ts):
//   { id, ideaId, from: "prototype" | "sharks", note?, skip? }   skip: Sharks whose suggestion to leave out
// turns the feedback an idea got at that checkpoint (its design scores, or the Sharks' verdicts)
// into its next version. The new version takes the idea's place and stays kept; the 3D model is
// rebuilt and novelty measured again by the page; the old version is kept with its scores.
// The model call runs outside the session lock; the result is written into the newest copy.
import type { NextRequest } from "next/server";
import { tankHandle, UserError } from "@/lib/tank/api";
import { applyAugment, augmentJob, sampleAugment } from "@/lib/tank/ideaBoard";
import { callModel, pickProvider, providerStatuses } from "@/lib/tank/llm";
import { cleanNote, designFeedback, isReworkFrom, sharkFeedback } from "@/lib/tank/rework";
import { getTank, mutateTank } from "@/lib/tank/store";
import { isProviderId } from "@/lib/tank/types";

export const maxDuration = 300;

export async function POST(req: NextRequest) {
  return tankHandle(async () => {
    const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    const id = typeof body.id === "string" ? body.id : "";
    if (!id) throw new UserError("Missing session id");
    if (!isReworkFrom(body.from) || body.from === "ideas") throw new UserError("Say where the feedback comes from: the prototype's design scores or the Sharks.");
    const s = await getTank(id);
    if (!s.brief) throw new UserError("Write the brief first.");
    const idea = s.ideas.find((x) => x.id === body.ideaId);
    if (!idea) throw new UserError("That idea could not be found. Reload the page and try again.");
    if (idea.set !== "platform") throw new UserError("The obvious answer is the yardstick, so it stays as it is. Rework one of your ideas.");

    const skip = Array.isArray(body.skip) ? body.skip.filter((x): x is string => typeof x === "string").slice(0, 8) : [];
    const feedback = body.from === "prototype" ? designFeedback(idea) : sharkFeedback(s, idea, skip);
    if (!feedback) throw new UserError(body.from === "prototype" ? "Score this design first: the rework is built from its design scores." : "The Sharks have not judged this version of the idea. Judge it first.");
    const note = cleanNote(body.note);
    const instruction = note ? `${feedback.instruction} The person adds: "${note}".` : feedback.instruction;

    // The model lane that wrote the idea reworks it, when it is connected.
    // An idea from a retired lane (GPT) goes to a current one.
    let provider = isProviderId(idea.provider) ? idea.provider : await pickProvider(s.mode);
    if (s.mode === "live") {
      const live = (await providerStatuses()).filter((p) => p.live).map((p) => p.id);
      if (!live.includes(provider)) provider = await pickProvider(s.mode);
    }
    const job = augmentJob(s, idea, instruction);
    const taken = s.ideas.filter((x) => x.id !== idea.id).map((x) => x.name);
    const res = await callModel({
      sessionId: id,
      mode: s.mode,
      provider,
      ...job,
      stage: `rework:${feedback.from}`,
      temperature: 0.9, // still an idea, but steered by feedback
      demo: () => sampleAugment(idea, note ? `${feedback.step}, and ${note}` : feedback.step, taken),
      meta: { idea: idea.id, from: feedback.from, scores: feedback.scores },
    });
    // The suggestions this version applied, so the version history and Your choices show them.
    const applied = (feedback.suggestions ?? []).filter((x) => x.used).map((x) => `Applied ${x.shark}'s suggestion: ${x.text}.`);
    return mutateTank(id, (now) => {
      const done = applyAugment(now, {
        ideaId: idea.id,
        instruction: [...feedback.points, ...applied, ...(note ? [`You added: ${note}`] : [])].join(" "),
        reply: res.data,
        provider,
        model: res.model,
        demo: res.demo,
        prompt_version: res.prompt_version,
        rework: { from: feedback.from, scores: feedback.scores, applied: (feedback.suggestions ?? []).filter((x) => x.used).map((x) => x.sharkId) },
      });
      if (!done) throw new UserError("That idea was removed while it was being reworked. Nothing was changed.");
    });
  }, req);
}
