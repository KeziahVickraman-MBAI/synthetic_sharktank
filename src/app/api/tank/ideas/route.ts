// POST /api/tank/ideas -> the updated TankSession. Stage 3 (Ideas): ideas grouped by industry.
//   { id, action: "start" }                         pick four industries for the brief and make their ideas
//   { id, action: "shuffle_industries" }            swap in four other industries (kept ideas stay)
//   { id, action: "custom_industries", industries: [{ name, description? }] }   use up to four industries the owner typed; the catalogue fills the rest
//   { id, action: "add_industry", name, description? | catalogue }   one more industry on the board (up to six)
//   { id, action: "remove_industry", industry }                      take one off (kept ideas stay; at least one remains)
//   { id, action: "compare_open" }                                    "Compare GLM and Kimi": the two lanes on the same jobs, diversity side by side (not added to the board)
//   { id, action: "shuffle_ideas", industry }       replace one industry's ideas that are not kept
//   { id, action: "augment", ideaId, instruction? } an improved version of one idea, in its place
//   { id, action: "restore_ideas", ideaIds }        "Your choices": ideas that left the board come back (no model call)
//   { id, action: "revert_idea", ideaId, replacedAt } "Your choices": an idea goes back to an earlier version (no model call)
// The model calls run OUTSIDE the session lock; the result is then written into the newest copy.
import type { NextRequest } from "next/server";
import { tankHandle, UserError } from "@/lib/tank/api";
import {
  applyAugment,
  applyAddIndustry,
  applyPlainChat,
  applyIndustries,
  applyRemoveIndustry,
  applyRestoreIdeas,
  applyRevertIdea,
  applyShuffleIdeas,
  areaIdeasJob,
  areaObviousJob,
  assertBoardOpen,
  augmentJob,
  boardLanes,
  industryOf,
  pickIndustries,
  plainChatFresh,
  plainChatJob,
  plainChatLane,
  planIndustries,
  planIndustry,
  seededRng,
  shuffleCount,
  type BoardResult,
  type IndustryPlan,
} from "@/lib/tank/ideaBoard";
import { callModel, pickProvider, providerStatuses } from "@/lib/tank/llm";
import { applyOpenCompare } from "@/lib/tank/openCompare";
import { runOpenCompare } from "@/lib/tank/openCompareServer";
import { getTank, mutateTank, newId } from "@/lib/tank/store";
import { isProviderId, type PlainChat, type ProviderId, type TankEvent, type TankSession } from "@/lib/tank/types";
import { CUSTOM_PREFIX, INDUSTRIES_MAX, MAX_CUSTOM, industryById, makeCustomIndustry, type Industry } from "../../../../../config/tank/industries";

export const maxDuration = 300; // a model on a local server can take minutes

const ideaId = () => newId("i");
const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

/**
 * Ask the plain question from the brief once (the same prompt as the "Try a direct AI chat" box),
 * so the idea prompt can list those answers as off-limits. Changes `s` in place and returns the
 * new answer to keep, or null when a fresh one is already stored. A failed call is logged, not thrown:
 * the ideas are still made, with the owner's own chat answers and the obvious answers as off-limits.
 */
async function ensurePlainChat(s: TankSession, lanes: readonly ProviderId[]): Promise<PlainAsked> {
  if (plainChatFresh(s)) return null;
  const provider = plainChatLane(lanes);
  try {
    const res = await callModel({ sessionId: s.id, mode: s.mode, provider, ...plainChatJob(s) });
    applyPlainChat(s, { provider, model: res.model, demo: res.demo, ideas: res.data.ideas });
    return { plain: s.plain_chat!, event: s.events[s.events.length - 1] };
  } catch (err) {
    return { plain: null, event: { at: new Date().toISOString(), type: "plain_chat_failed", detail: { provider, error: message(err) } } };
  }
}
type PlainAsked = { plain: PlainChat | null; event: TankEvent } | null;

/** Keep a newly asked plain chat answer (and its log entry) in the newest copy of the session. */
const keepPlain = (now: TankSession, asked: PlainAsked) => {
  if (!asked) return;
  if (asked.plain) now.plain_chat = asked.plain;
  now.events.push(asked.event);
};

/** Run every model call in the plans at once. A failed call is recorded, not thrown: the other ideas still arrive. */
async function runPlans(s: TankSession, plans: IndustryPlan[]): Promise<BoardResult> {
  const result: BoardResult = { made: [], failed: [] };
  const one = async (industry: string, provider: ProviderId, obvious: boolean, axes: { domains: string[]; forms?: string[]; signals?: string[] }, job: ReturnType<typeof areaIdeasJob>) => {
    try {
      const res = await callModel({ sessionId: s.id, mode: s.mode, provider, ...job });
      result.made.push({ industry, provider, model: res.model, demo: res.demo, prompt_version: res.prompt_version, obvious, ...axes, replies: res.data.ideas });
    } catch (err) {
      result.failed.push({ industry, provider, error: message(err) });
    }
  };
  await Promise.all(
    plans.flatMap((plan) => [
      ...plan.slots.map((slot) =>
        one(plan.industry.id, slot.provider, false, { domains: slot.domains.map((d) => d.name), forms: slot.forms.map((d) => d.name), signals: slot.signals.map((d) => d.name) }, areaIdeasJob(s, plan.industry, slot)),
      ),
      ...(plan.obvious ? [one(plan.industry.id, plan.obvious, true, { domains: [] }, areaObviousJob(s, plan.industry))] : []),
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
    if (body.action === "compare_open") {
      // The GLM and Kimi lanes on the same jobs, measured side by side. Nothing is added to the board.
      if (s.mode === "live") {
        const hf = (await providerStatuses()).filter((p) => p.id === "glm" || p.id === "kimi");
        if (!hf.some((p) => p.live)) throw new UserError(`Neither GLM nor Kimi is connected. ${hf[0]?.note ?? "Add HF_TOKEN to .env.local and restart."}`);
      }
      const result = await runOpenCompare(s);
      return mutateTank(id, (now) => {
        applyOpenCompare(now, result);
      });
    }
    if (body.action === "remove_industry") {
      // No model is needed to take an industry away.
      const industry = industryOf(s, String(body.industry ?? ""));
      if (!industry || !s.industries?.includes(industry.id)) throw new UserError("That industry is not on screen. Reload the page and try again.");
      if (s.industries.length < 2) throw new UserError("Keep at least one industry on the board.");
      return mutateTank(id, (now) => {
        applyRemoveIndustry(now, { industry: industry.id });
      });
    }
    if (body.action === "restore_ideas") {
      const ids = Array.isArray(body.ideaIds) ? body.ideaIds.filter((x): x is string => typeof x === "string").slice(0, 24) : [];
      if (!ids.length) throw new UserError("Pick an idea to restore.");
      return mutateTank(id, (now) => {
        applyRestoreIdeas(now, { ids });
      });
    }
    if (body.action === "revert_idea") {
      return mutateTank(id, (now) => {
        applyRevertIdea(now, { ideaId: String(body.ideaId ?? ""), replacedAt: String(body.replacedAt ?? "") });
      });
    }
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
        const plain = await ensurePlainChat(s, lanes);
        const result = await runPlans(s, planIndustries(s, picks, lanes, rng));
        return mutateTank(id, (now) => {
          keepPlain(now, plain);
          applyIndustries(now, { reason, industries: picks.map((p) => p.id), result, newId: ideaId });
        });
      }

      case "add_industry": {
        // One more industry: a name the owner typed, or one from the catalogue by id.
        if (!s.industries?.length) throw new UserError("Show the first ideas before adding an industry.");
        if (s.industries.length >= INDUSTRIES_MAX) throw new UserError(`The board holds up to ${INDUSTRIES_MAX} industries. Remove one first.`);
        const fromList = body.catalogue ? industryById(String(body.catalogue)) : null;
        const typed = fromList ? null : makeCustomIndustry({ name: body.name, description: body.description });
        const industry = fromList ?? (typed ? (industryById(typed.id.slice(CUSTOM_PREFIX.length)) ?? typed) : null);
        if (!industry) throw new UserError("Type the industry's name, or pick one from the list.");
        if (s.industries.includes(industry.id)) throw new UserError(`${industry.name} is already on the board.`);
        const plain = await ensurePlainChat(s, lanes);
        const result = await runPlans(s, planIndustries(s, [industry], lanes, rng));
        return mutateTank(id, (now) => {
          keepPlain(now, plain);
          applyAddIndustry(now, { industry, custom: industry.id.startsWith(CUSTOM_PREFIX), result, newId: ideaId });
        });
      }

      case "custom_industries": {
        // The owner types up to four industries. They take places on the board; the catalogue fills the rest.
        const typed = Array.isArray(body.industries) ? body.industries.slice(0, 12) : [];
        const own: Industry[] = [];
        for (const raw of typed) {
          const made = raw && typeof raw === "object" ? makeCustomIndustry(raw as Record<string, unknown>) : null;
          if (!made || own.some((x) => x.id === made.id)) continue;
          // A name that is already a catalogue industry uses the catalogue's, so it keeps its icon and wording.
          const known = industryById(made.id.slice(CUSTOM_PREFIX.length)) ?? null;
          own.push(known ?? made);
        }
        if (!own.length) throw new UserError("Type at least one industry, for example “Elderly care” or “Balcony gardening”.");
        if (own.length > MAX_CUSTOM) throw new UserError(`Use up to ${MAX_CUSTOM} industries at a time.`);
        const reason = s.industries?.length ? "shuffle" : "start";
        const picks = pickIndustries(s.brief!, { fixed: own, current: s.industries, seen: s.industries_seen, rng: s.mode === "live" ? Math.random : undefined });
        const plain = await ensurePlainChat(s, lanes);
        const result = await runPlans(s, planIndustries(s, picks, lanes, rng));
        return mutateTank(id, (now) => {
          keepPlain(now, plain);
          applyIndustries(now, { reason, industries: picks.map((p) => p.id), custom: own.filter((x) => x.id.startsWith(CUSTOM_PREFIX)), result, newId: ideaId });
        });
      }

      case "shuffle_ideas": {
        const industry = industryOf(s, String(body.industry ?? ""));
        if (!industry || !s.industries?.includes(industry.id)) throw new UserError("That industry is not on screen. Reload the page and try again.");
        const count = shuffleCount(s, industry.id);
        if (count === 0) throw new UserError("Every idea here is kept. Take one out of Kept to shuffle it.");
        const turn = s.events.filter((e) => e.type === "ideas_shuffled").length + 1; // start on a different lane each time
        const plain = await ensurePlainChat(s, lanes);
        const result = await runPlans(s, [planIndustry(s, industry, lanes, { count, turn, rng })]);
        return mutateTank(id, (now) => {
          keepPlain(now, plain);
          applyShuffleIdeas(now, { industry: industry.id, result, newId: ideaId });
        });
      }

      case "augment": {
        const idea = s.ideas.find((x) => x.id === body.ideaId);
        if (!idea) throw new UserError("That idea could not be found. Reload the page and try again.");
        if (idea.set !== "platform") throw new UserError("The obvious answer is the yardstick, so it stays as it is. Augment one of your ideas.");
        const instruction = String(body.instruction ?? "").replace(/\s+/g, " ").trim().slice(0, 300) || null;
        // The lane that wrote the idea improves it; an idea from a retired lane (GPT) goes to a current one.
        const provider = s.mode === "live" ? (lanes.includes(idea.provider) ? idea.provider : await pickProvider(s.mode)) : isProviderId(idea.provider) ? idea.provider : await pickProvider(s.mode);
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
