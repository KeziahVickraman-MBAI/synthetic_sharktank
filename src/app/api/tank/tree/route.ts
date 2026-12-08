// POST /api/tank/tree -> the updated TankSession.
//   { id, action: "seed" }                                                plant the seeds if nothing is planted
//   { id, action: "iterate", ideaId, instruction?, card?, providers? }    one new branch per model lane
//   { id, action: "mutate", ideaId, providers? }                          a branch with a random wild twist
//   { id, action: "merge", ideaId, otherId, note?, provider? }            two ideas blended into a hybrid
// Model calls run outside the session lock; the new ideas are added to the newest copy afterwards.
import type { NextRequest } from "next/server";
import { tankHandle, UserError } from "@/lib/tank/api";
import { callModel, pickProvider, providerStatuses, TankLLMError } from "@/lib/tank/llm";
import { plantSeeds } from "@/lib/tank/seeds";
import { getTank, logTankEvent, mutateTank, newId } from "@/lib/tank/store";
import { applyBranches, parseTree, planBranch, type Grown } from "@/lib/tank/tree";
import { BranchIdeaOutput, PROVIDER_IDS, platformIdeas } from "@/lib/tank/types";

export const maxDuration = 300; // a local open-weight model can take minutes

export async function POST(req: NextRequest) {
  return tankHandle(async () => {
    const request = parseTree(await req.json().catch(() => null));
    const s = await getTank(request.id);

    if (request.action === "seed") {
      if (s.ideas.some((i) => i.planted)) return s; // already seeded: nothing to write
      if (!platformIdeas(s).length) throw new UserError("Generate ideas first.");
      return mutateTank(s.id, (fresh) => {
        const seeds = plantSeeds(fresh);
        if (seeds.length) logTankEvent(fresh, "seeds_planted", { ideas: seeds.map((i) => i.name), by: fresh.novelty ? "highest novelty index in each model lane" : "first idea in each model lane" });
      });
    }

    const usable = s.mode === "demo" ? PROVIDER_IDS : (await providerStatuses()).filter((p) => p.live).map((p) => p.id);
    const plan = planBranch(s, request, { usable });
    if (!plan.providers.length) plan.providers = [await pickProvider(s.mode)];

    const settled = await Promise.allSettled(
      plan.providers.map((provider) =>
        callModel({ sessionId: s.id, mode: s.mode, provider, stage: plan.stage, promptId: plan.promptId, vars: plan.vars, schema: BranchIdeaOutput, check: plan.check, demo: () => plan.demo(provider), meta: plan.meta }),
      ),
    );
    const grown: Grown[] = [];
    const failures: string[] = [];
    settled.forEach((r, k) => {
      if (r.status === "fulfilled") grown.push({ id: newId("i"), provider: plan.providers[k], reply: r.value.data, model: r.value.model, demo: r.value.demo, prompt_version: r.value.prompt_version });
      else failures.push(r.reason instanceof Error ? r.reason.message : String(r.reason));
    });
    // Keep the branches that grew; only fail when none did.
    if (!grown.length) throw new TankLLMError(failures.join(" "));

    return mutateTank(s.id, (fresh) => {
      applyBranches(fresh, plan, grown);
      if (failures.length) logTankEvent(fresh, "branch_failed", { op: plan.op, errors: failures });
    });
  }, req);
}
