// POST /api/tank/generate { id, provider, set, force? } -> the updated TankSession.
// One model lane, one set, exactly three ideas. The run is recorded as pending, the model is
// called OUTSIDE the session lock, and the result (or the error) is applied to the newest copy.
// A failed model call is not an HTTP error: the run is saved as "error" and the screen offers a retry.
import type { NextRequest } from "next/server";
import { tankHandle } from "@/lib/tank/api";
import { alignToDomains, assertCanGenerate, beginRun, domainsForRun, failRun, finishRun, generationJob, parseGenerate, runIsSettled } from "@/lib/tank/generate";
import { callModel, providerStatuses } from "@/lib/tank/llm";
import { getTank, mutateTank, newId } from "@/lib/tank/store";
import type { AnalogyDomain } from "../../../../../config/tank/analogy-domains";
import type { GenRun } from "@/lib/tank/types";

export const maxDuration = 300; // a local open-weight model can take minutes

export async function POST(req: NextRequest) {
  return tankHandle(async () => {
    const { id, provider, set, force } = parseGenerate(await req.json().catch(() => null));
    const statuses = await providerStatuses();

    // Nothing to do (already done, or already on its way): answer without writing.
    const current = await getTank(id);
    assertCanGenerate(current, provider, statuses);
    if (runIsSettled(current, provider, set, force)) return current;

    // Decide again inside the lock, on the newest copy, so two requests for the same lane cannot both start.
    let started: { run: GenRun; domains: AnalogyDomain[] } | null = null;
    const pending = await mutateTank(id, (s) => {
      assertCanGenerate(s, provider, statuses);
      if (runIsSettled(s, provider, set, force)) return;
      const domains = set === "platform" ? domainsForRun(s, provider) : [];
      const model = s.mode === "demo" ? "demo" : (statuses.find((p) => p.id === provider)?.model ?? "");
      started = { run: beginRun(s, { provider, set, force, model, domains: domains.map((d) => d.name) }), domains };
    });
    if (!started) return pending;
    const { run, domains } = started as { run: GenRun; domains: AnalogyDomain[] };

    try {
      const job = generationJob(pending, provider, set, domains);
      const res = await callModel({ sessionId: id, mode: pending.mode, provider, ...job });
      const replies = set === "platform" ? alignToDomains(res.data.ideas, run.analogy_domains) : res.data.ideas;
      return await mutateTank(id, (s) => {
        finishRun(s, { run, replies, ids: replies.map(() => newId("i")), model: res.model, demo: res.demo, prompt_version: res.prompt_version });
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return mutateTank(id, (s) => {
        failRun(s, { run, message });
      });
    }
  }, req);
}
