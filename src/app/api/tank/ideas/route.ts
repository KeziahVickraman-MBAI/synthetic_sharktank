// POST /api/tank/ideas -> the updated TankSession. Stage 3 (Ideas): ideas grouped by industry.
//   { id, action: "prepare" }                       ask the plain chat question ahead of the first board (no ideas made)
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
  chooseCandidates,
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
  variantSlot,
  type BoardResult,
  type CandidatePick,
  type IndustryPlan,
  type Slot,
} from "@/lib/tank/ideaBoard";
import { askText, plainBaseline } from "@/lib/tank/ask";
import { embedTexts } from "@/lib/tank/backend";
import { centroid, cosineDistance, lexicalEmbed } from "@/lib/tank/novelty";
import type { IdeaReply } from "@/lib/tank/ideas";
import { callModel, pickProvider, providerStatuses } from "@/lib/tank/llm";
import { antiSeedText } from "../../../../../config/tank/antialgorithm";
import { trizLabel } from "../../../../../config/tank/triz";
import { BOARD_MIN_ATTEMPT_MS, BOARD_MS, HEDGE_AFTER_MS } from "@/lib/tank/speed";
import { applyOpenCompare } from "@/lib/tank/openCompare";
import { runOpenCompare } from "@/lib/tank/openCompareServer";
import { getTank, mutateTank, newId } from "@/lib/tank/store";
import { baselineIdeas, ideaText, isProviderId, type PlainChat, type ProviderId, type TankEvent, type TankSession } from "@/lib/tank/types";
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
async function ensurePlainChat(s: TankSession, lanes: readonly ProviderId[], deadline = Date.now() + 60_000): Promise<PlainAsked> {
  // Live runs only: a sample run keeps its dated measurements, which were made without it.
  if (s.mode !== "live" || plainChatFresh(s)) return null;
  const provider = plainChatLane(lanes);
  try {
    const res = await callModel({ sessionId: s.id, mode: s.mode, provider, ...plainChatJob(s), deadline, minAttemptMs: BOARD_MIN_ATTEMPT_MS });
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

/**
 * How far each candidate idea sits from the centre of the plain answers (the stored "what any AI
 * suggests" ideas, this board's new ones and the plain chat answer): the same yardstick and distance
 * as the novelty score. Semantic embeddings when the service answers within 6 seconds, otherwise the
 * word-based measure, so choosing never holds the board up. Null when there is nothing to measure against.
 */
/** ideaText reads only name, pitch, description and form, which every reply has. */
const replyText = (r: IdeaReply) => ideaText(r as unknown as Parameters<typeof ideaText>[0]);

async function distanceFromPlain(s: TankSession, obvious: readonly IdeaReply[], candidates: readonly IdeaReply[]): Promise<Map<IdeaReply, number> | null> {
  const yard = [...baselineIdeas(s).map(ideaText), ...obvious.map(replyText), ...plainBaseline(s).map(askText)];
  if (!yard.length || !candidates.length) return null;
  const texts = [...yard, ...candidates.map(replyText)];
  const semantic = await Promise.race([embedTexts(texts).catch(() => null), new Promise<null>((done) => setTimeout(() => done(null), 6_000))]);
  const vectors = semantic && semantic.vectors.length === texts.length ? semantic.vectors : lexicalEmbed(texts);
  const centre = centroid(vectors.slice(0, yard.length));
  if (!centre) return null;
  return new Map(candidates.map((c, k) => [c, cosineDistance(vectors[yard.length + k], centre)]));
}

/**
 * Run every model call in the plans at once, inside the board's time budget (src/lib/tank/speed.ts).
 * A slot whose lane is slow or fails is also sent to Claude when Claude is connected; the first good
 * answer is used. A failed call is recorded, not thrown: the other ideas still arrive.
 */
async function runPlans(s: TankSession, plans: IndustryPlan[], lanes: readonly ProviderId[] = []): Promise<BoardResult> {
  const result: BoardResult = { made: [], failed: [] };
  const order = new Map<BoardResult["made"][number], number>();
  const deadline = Date.now() + BOARD_MS;
  const backup: ProviderId | null = lanes.includes("claude") ? "claude" : null;
  const ask = (provider: ProviderId, job: ReturnType<typeof areaIdeasJob>) =>
    callModel({ sessionId: s.id, mode: s.mode, provider, ...job, deadline, minAttemptMs: BOARD_MIN_ATTEMPT_MS }).then((res) => ({ res, provider }));

  /** The lane's answer, or Claude's when the lane is still silent after HEDGE_AFTER_MS or has failed. */
  const answer = (provider: ProviderId, job: ReturnType<typeof areaIdeasJob>) => {
    const first = ask(provider, job);
    if (!backup || provider === backup || s.mode !== "live") return first;
    const second = new Promise<Awaited<typeof first>>((resolve, reject) => {
      let sent = false;
      const go = () => {
        if (sent) return;
        sent = true;
        ask(backup, { ...job, meta: { ...job.meta, backup_for: provider } }).then(resolve, reject);
      };
      const timer = setTimeout(go, HEDGE_AFTER_MS);
      first.then(() => clearTimeout(timer), () => (clearTimeout(timer), go()));
    });
    return Promise.any([first, second]).catch((err: AggregateError) => {
      throw err.errors?.[0] ?? err;
    });
  };

  const one = async (rank: number, industry: string, provider: ProviderId, obvious: boolean, axes: { domains: string[]; forms?: string[]; signals?: string[]; seeds?: string[]; triz?: string[] }, job: ReturnType<typeof areaIdeasJob>) => {
    try {
      const { res, provider: by } = await answer(provider, job);
      const made = { industry, provider: by, model: res.model, demo: res.demo, prompt_version: res.prompt_version, obvious, ...axes, replies: res.data.ideas };
      result.made.push(made);
      order.set(made, rank);
    } catch (err) {
      result.failed.push({ industry, provider, error: message(err) });
    }
  };

  // Our ideas, in a live run: two candidates per slot, asked at the same time (the second with another
  // antialgorithm seed and TRIZ principle, and without the Claude backup, so Claude is not asked twice
  // as often). The more novel candidate of each idea is kept, once the plain answers are back.
  type Got = Awaited<ReturnType<typeof answer>>;
  const pairs: { rank: number; industry: string; slot: Slot; twin: Slot | null; first: Got | null; second: Got | null; error: string | null }[] = [];
  const both = async (rank: number, plan: IndustryPlan, slot: Slot) => {
    const twin = s.mode === "live" ? variantSlot(s, slot) : null;
    const pair: (typeof pairs)[number] = { rank, industry: plan.industry.id, slot, twin, first: null, second: null, error: null };
    pairs.push(pair);
    const secondJob = twin ? areaIdeasJob(s, plan.industry, twin) : null;
    const [a, b] = await Promise.allSettled([
      answer(slot.provider, areaIdeasJob(s, plan.industry, slot)),
      secondJob ? ask(slot.provider, { ...secondJob, meta: { ...secondJob.meta, candidate: "second" } }) : Promise.resolve(null),
    ]);
    if (a.status === "fulfilled") pair.first = a.value;
    else pair.error = message(a.reason);
    if (b.status === "fulfilled") pair.second = b.value;
  };
  await Promise.all(
    plans.flatMap((plan, p) => [
      ...plan.slots.map((slot, k) => both(p * 10 + k, plan, slot)),
      ...(plan.obvious ? [one(p * 10 + 9, plan.industry.id, plan.obvious, true, { domains: [] }, areaObviousJob(s, plan.industry))] : []),
    ]),
  );

  const distance = pairs.some((x) => x.first && x.second) ? await distanceFromPlain(s, result.made.filter((m) => m.obvious).flatMap((m) => m.replies), pairs.flatMap((x) => [...(x.first?.res.data.ideas ?? []), ...(x.second?.res.data.ideas ?? [])])) : null;
  const keptNames: string[] = [];
  for (const pair of pairs.sort((a, b) => a.rank - b.rank)) {
    const { slot, twin, first, second } = pair;
    if (!first && !second) {
      result.failed.push({ industry: pair.industry, provider: slot.provider, error: pair.error ?? "No ideas came back." });
      continue;
    }
    const from = (got: Got) => ({ provider: got.provider, model: got.res.model, demo: got.res.demo, prompt_version: got.res.prompt_version, replies: got.res.data.ideas as IdeaReply[] });
    const a = first ? from(first) : null;
    const b = second ? from(second) : null;
    let replies: IdeaReply[];
    let source: NonNullable<typeof a>;
    let fromTwin: boolean[];
    let picks: CandidatePick[] | undefined;
    if (a && b && distance) {
      const d = (r: IdeaReply) => distance.get(r) ?? null;
      if (a.provider === b.provider && a.model === b.model) {
        // Same model wrote both: keep the more novel candidate idea by idea.
        const chosen = chooseCandidates(a.replies, b.replies, d, keptNames);
        replies = chosen.replies;
        picks = chosen.picks;
        fromTwin = replies.map((r) => b.replies.includes(r));
        source = a;
      } else {
        // A backup model wrote one of them: keep the whole set that is further out, so each idea names its real model.
        const mean = (xs: IdeaReply[]) => xs.reduce((t, r) => t + (d(r) ?? 0), 0) / Math.max(1, xs.length);
        const useB = mean(b.replies) > mean(a.replies);
        source = useB ? b : a;
        replies = source.replies;
        fromTwin = replies.map(() => useB);
        const other = useB ? a : b;
        picks = replies.map((r, k) => ({ kept: r.name, dropped: other.replies[k]?.name ?? null, kept_distance: d(r), dropped_distance: other.replies[k] ? d(other.replies[k]) : null }));
      }
    } else {
      source = (a ?? b)!;
      replies = source.replies;
      fromTwin = replies.map(() => !a);
    }
    const slotOf = (k: number) => (fromTwin[k] && twin ? twin : slot);
    keptNames.push(...replies.map((r) => r.name));
    const made = {
      industry: pair.industry,
      provider: source.provider,
      model: source.model,
      demo: source.demo,
      prompt_version: source.prompt_version,
      obvious: false,
      domains: slot.domains.map((x) => x.name),
      forms: slot.forms.map((x) => x.name),
      signals: slot.signals.map((x) => x.name),
      seeds: replies.map((_, k) => slotOf(k).seeds[k]).filter(Boolean).map(antiSeedText),
      triz: replies.map((_, k) => slotOf(k).triz[k]).filter(Boolean).map(trizLabel),
      innovation: (slot.innovation ?? []).map((t) => t.name),
      ...(picks ? { picks } : {}),
      replies,
    };
    result.made.push(made);
    order.set(made, pair.rank);
  }
  // Keep the order of the plan (industry, then slot, obvious answer last), whatever order the answers came back in.
  result.made.sort((a, b) => order.get(a)! - order.get(b)!);
  if (!result.made.some((m) => !m.obvious)) throw new UserError(result.failed[0]?.error ?? "No ideas came back. Try again.");
  return result;
}

/**
 * Make the board's ideas while the plain chat question runs beside them (never in front: it would add
 * its whole time to the wait). The ideas use the plain chat answer only when it was already stored,
 * normally by "prepare" when the page opened; a new answer is kept for the next shuffle.
 */
async function board(s: TankSession, lanes: readonly ProviderId[], plans: IndustryPlan[]): Promise<{ result: BoardResult; plain: PlainAsked }> {
  const plainP = ensurePlainChat({ ...s, events: [...s.events] }, lanes, Date.now() + BOARD_MS);
  const [result, plain] = await Promise.all([runPlans(s, plans, lanes), plainP]);
  return { result, plain };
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
      case "prepare": {
        // Sent when the Ideas page opens: ask the plain chat question now, so the first board can list
        // its answers as off-limits without waiting for it. Nothing else changes.
        if (s.industries?.length || plainChatFresh(s)) return s;
        const plain = await ensurePlainChat(s, lanes);
        return mutateTank(id, (now) => {
          if (!plainChatFresh(now)) keepPlain(now, plain);
        });
      }

      case "start":
      case "shuffle_industries": {
        const reason = body.action === "start" ? "start" : "shuffle";
        if (reason === "start" && s.industries?.length) return s;
        if (reason === "shuffle" && !s.industries?.length) throw new UserError("There are no ideas to shuffle yet.");
        const picks = pickIndustries(s.brief!, { current: s.industries, seen: s.industries_seen, example: s.mode === "demo" && s.example, rng: s.mode === "live" ? Math.random : undefined });
        const { result, plain } = await board(s, lanes, planIndustries(s, picks, lanes, rng));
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
        const { result, plain } = await board(s, lanes, planIndustries(s, [industry], lanes, rng));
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
        const { result, plain } = await board(s, lanes, planIndustries(s, picks, lanes, rng));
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
        const { result, plain } = await board(s, lanes, [planIndustry(s, industry, lanes, { count, turn, rng })]);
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
