// POST /api/tank/ideas -> the updated TankSession. Stage 3 (Ideas): ideas grouped by industry.
//   { id, action: "start" }                         pick four industries for the brief and make their ideas
//   { id, action: "shuffle_industries" }            swap in four other industries (kept ideas stay)
//   { id, action: "shuffle_ideas", industry }       replace one industry's ideas that are not kept
//   { id, action: "augment", ideaId, instruction? } an improved version of one idea, in its place
// The model calls run OUTSIDE the session lock; the result is then written into the newest copy.
import type { NextRequest } from "next/server";
import { tankHandle, UserError } from "@/lib/tank/api";
import {
  applyAugment,
  applyIndustries,
  applyShuffleIdeas,
  areaIdeasJob,
  areaObviousJob,
  assertBoardOpen,
  augmentJob,
  boardLanes,
  pickIndustries,
  planIndustries,
  planIndustry,
  seededRng,
  shuffleCount,
  type BoardResult,
  type IndustryPlan,
} from "@/lib/tank/ideaBoard";
import { callModel, pickProvider, providerStatuses } from "@/lib/tank/llm";
import { getTank, mutateTank, newId } from "@/lib/tank/store";
import type { ProviderId, TankSession } from "@/lib/tank/types";
import { industryById } from "../../../../../config/tank/industries";

export const maxDuration = 300; // a local open-weight model can take minutes

const ideaId = () => newId("i");
const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Run every model call in the plans at once. A failed call is recorded, not thrown: the other ideas still arrive. */
async function runPlans(s: TankSession, plans: IndustryPlan[]): Promise<BoardResult> {
  const result: BoardResult = { made: [], failed: [] };
  const one = async (industry: string, provider: ProviderId, obvious: boolean, domains: string[], job: ReturnType<typeof areaIdeasJob>) => {
    try {
      const res = await callModel({ sessionId: s.id, mode: s.mode, provider, ...job });
      result.made.push({ industry, provider, model: res.model, demo: res.demo, prompt_version: res.prompt_version, obvious, domains, replies: res.data.ideas });
    } catch (err) {
      result.failed.push({ industry, provider, error: message(err) });
    }
  };
  await Promise.all(
    plans.flatMap((plan) => [
      ...plan.slots.map((slot) => one(plan.industry.id, slot.provider, false, slot.domains.map((d) => d.name), areaIdeasJob(s, plan.industry, slot))),
      ...(plan.obvious ? [one(plan.industry.id, plan.obvious, true, [], areaObviousJob(s, plan.industry))] : []),
    ]),
  );
  // Keep the order of the plan (industry, then lane, obvious answer last), whatever order the answers came back in.
  const rank = (m: BoardResult["made"][number]) => {
    const plan = plans.findIndex((p) => p.industry.id === m.industry);
    return plan * 10 + (m.obvious ? 9 : plans[plan].slots.findIndex((x) => x.provider === m.provider));
  };
  result.made.sort((a, b) => rank(a) - rank(b));
  if (!result.made.some((m) => !m.obvious)) throw new UserError(result.failed[0]?.error ?? "No ideas came back. Try again.");
  return result;
}

export async function POST(req: NextRequest) {
  return tankHandle(async () => {
    const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    const id = typeof body.id === "string" ? body.id : "";
    if (!id) throw new UserError("Missing session id");
    const s = await getTank(id);
    assertBoardOpen(s);
    const lanes = boardLanes(s, await providerStatuses());
    // Sample runs are repeatable: the same session state gives the same picks.
    const rng = s.mode === "demo" ? seededRng(`${s.id}:${s.events.length}`) : undefined;

    switch (body.action) {
      case "start":
      case "shuffle_industries": {
        const reason = body.action === "start" ? "start" : "shuffle";
        if (reason === "start" && s.industries?.length) return s;
        if (reason === "shuffle" && !s.industries?.length) throw new UserError("There are no ideas to shuffle yet.");
        const picks = pickIndustries(s.brief!, { current: s.industries, seen: s.industries_seen, example: s.mode === "demo" && s.example, rng: s.mode === "live" ? Math.random : undefined });
        const result = await runPlans(s, planIndustries(s, picks, lanes, rng));
        return mutateTank(id, (now) => {
          applyIndustries(now, { reason, industries: picks.map((p) => p.id), result, newId: ideaId });
        });
      }

      case "shuffle_ideas": {
        const industry = industryById(String(body.industry ?? ""));
        if (!industry || !s.industries?.includes(industry.id)) throw new UserError("That industry is not on screen. Reload the page and try again.");
        const count = shuffleCount(s, industry.id);
        if (count === 0) throw new UserError("Every idea here is kept. Take one out of Kept to shuffle it.");
        const turn = s.events.filter((e) => e.type === "ideas_shuffled").length + 1; // start on a different lane each time
        const result = await runPlans(s, [planIndustry(s, industry, lanes, { count, turn, rng })]);
        return mutateTank(id, (now) => {
          applyShuffleIdeas(now, { industry: industry.id, result, newId: ideaId });
        });
      }

      case "augment": {
        const idea = s.ideas.find((x) => x.id === body.ideaId);
        if (!idea) throw new UserError("That idea could not be found. Reload the page and try again.");
        if (idea.set !== "platform") throw new UserError("The obvious answer is the yardstick, so it stays as it is. Augment one of your ideas.");
        const instruction = String(body.instruction ?? "").replace(/\s+/g, " ").trim().slice(0, 300) || null;
        const provider = s.mode === "live" ? (lanes.includes(idea.provider) ? idea.provider : await pickProvider(s.mode)) : idea.provider;
        const res = await callModel({ sessionId: id, mode: s.mode, provider, ...augmentJob(s, idea, instruction) });
        return mutateTank(id, (now) => {
          if (!applyAugment(now, { ideaId: idea.id, instruction, reply: res.data, provider, model: res.model, demo: res.demo, prompt_version: res.prompt_version })) throw new UserError("That idea was shuffled away while it was being improved. Nothing was changed.");
        });
      }

      default:
        throw new UserError(`Unknown action: ${String(body.action)}`);
    }
  }, req);
}
