// Stage 3 (Ideas): ideas grouped by "industry" (a kind of AI-native home device). This file is the pure part:
// which four areas to show, which model lane writes which idea, what each model is asked, the
// scripted sample answers, and how a result is written into the session (with a log event for
// every step). The route (src/app/api/tank/ideas/route.ts) does the model calls around it.
// No "server-only" here, so tests can load it.
import { z } from "zod";
import { ANALOGY_DOMAINS, domainByName, type AnalogyDomain } from "../../../config/tank/analogy-domains";
import { PRODUCT_FORMS, PRODUCT_SIGNALS, type ProductForm, type ProductSignal } from "../../../config/tank/product-axes";
import { antiSeedText, pickAntiSeeds, type AntiSeed } from "../../../config/tank/antialgorithm";
import { pickTriz, trizLabel, trizText, type TrizPrinciple } from "../../../config/tank/triz";
import { innovationText, pickInnovationTypes, type InnovationType } from "../../../config/tank/design-methods";
import { AskOutput, SAMPLE_ANSWERS, defaultQuestion, plainBaseline } from "./ask";
import { EXAMPLE_INDUSTRY_IDS, IDEAS_PER_INDUSTRY, INDUSTRIES, INDUSTRIES_MAX, INDUSTRIES_SHOWN, industryById, industryIn, type Industry } from "../../../config/tank/industries";
import { briefText, playText } from "./brief";
import { EXAMPLE_AUGMENTS, EXAMPLE_BY_INDUSTRY } from "./demo/example";
import { moonshots } from "./practicality";
import { UserError } from "./errors";
import { lockReason } from "./flow";
import { PlatformDraftOutput } from "./generate";
import { ideaPromptText, makeIdea, type IdeaReply } from "./ideas";
import { pickDomains, shuffled, type Rng } from "./seeds";
import { QUICK } from "./speed";
import { AugmentIdeaOutput, BaselineIdeasOutput, PROVIDER_IDS, industryIdeas, obviousIdea, type ArchivedIdea, type Brief, type Idea, type IdeaMethods, type IdeaVersion, type ProviderId, type PlainChat, type ProviderStatus, type TankSession } from "./types";

export const PROMPT_AREA_IDEAS = "tank_area_ideas";
export const PROMPT_AREA_OBVIOUS = "tank_area_obvious";
export const PROMPT_AUGMENT = "tank_augment";
/** The plain chat question uses the same prompt as the "Try a direct AI chat" box, so it is what that box would say. */
export const PROMPT_PLAIN_CHAT = "tank_ask";

// ---------- small helpers ----------

const lowerFirst = (t: string) => (t && /^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
const clause = (t: string) => lowerFirst((t.replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s/)[0] ?? "").replace(/[.!?]+$/, ""));
const titleCase = (t: string) => t.replace(/\b[a-z]/g, (c) => c.toUpperCase());
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** A repeatable random source, so sample mode gives the same answer for the same session state. */
export function seededRng(seed: string): Rng {
  let h = 2166136261;
  for (let k = 0; k < seed.length; k++) h = Math.imul(h ^ seed.charCodeAt(k), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An idea something else still depends on is never shuffled away. */
export const isHeld = (s: TankSession, idea: Idea) =>
  moonshots(s).some(r => r.idea.id === idea.id) || idea.shortlisted || !!s.panel?.option_ids.includes(idea.id) || s.panel?.control_id === idea.id || s.winner?.idea_id === idea.id || s.winner?.baseline_id === idea.id;

/** The areas on screen now, as deck entries. */
export const industryOf = (s: Pick<TankSession, "custom_industries">, id: string | null | undefined): Industry | null => industryIn(s.custom_industries, id);
export const shownIndustries = (s: TankSession): Industry[] => [...new Set([...(s.industries ?? []), ...moonshots(s).flatMap(r => r.idea.industry ? [r.idea.industry] : [])])].map((id) => industryOf(s, id)).filter((x): x is Industry => !!x);

// ---------- which industries ----------

/** How many of an area's keywords appear in the brief (whole words). */
export function industryFit(industry: Industry, brief: Brief): number {
  const words = new Set(`${brief.target_user} ${brief.problem} ${brief.context_of_use} ${brief.constraints.join(" ")}`.toLowerCase().split(/[^a-z]+/));
  return industry.keywords.filter((k) => words.has(k)).length;
}

/**
 * Four areas of home life for this brief. Never one that is on screen now; areas not shown yet come
 * before areas seen earlier (least recently seen first); then the best fit to the brief's words.
 * Without `rng` the pick is fully repeatable (sample mode). With it, ties are broken at random.
 */
export function pickIndustries(brief: Brief, o: { current?: readonly string[]; seen?: readonly string[]; example?: boolean; rng?: Rng; n?: number; fixed?: readonly Industry[] } = {}): Industry[] {
  const current = o.current ?? [];
  const seen = o.seen ?? [];
  const n = o.n ?? INDUSTRIES_SHOWN;
  // The owner's own industries come first; the catalogue fills the places that are left.
  const fixed = (o.fixed ?? []).slice(0, n);
  if (fixed.length) {
    if (fixed.length >= n) return [...fixed];
    const taken = [...current, ...fixed.map((x) => x.id)];
    return [...fixed, ...pickIndustries(brief, { ...o, fixed: [], example: false, current: taken, n: n - fixed.length })];
  }
  if (o.example && seen.length === 0 && current.length === 0) return EXAMPLE_INDUSTRY_IDS.slice(0, n).map((id) => industryById(id)!);
  const order = o.rng ? shuffled(INDUSTRIES, o.rng) : INDUSTRIES;
  return order
    .filter((x) => !current.includes(x.id))
    .map((industry, at) => ({ industry, at, last: seen.lastIndexOf(industry.id), fit: industryFit(industry, brief) }))
    .sort((a, b) => a.last - b.last || b.fit - a.fit || a.at - b.at)
    .slice(0, n)
    .map((x) => x.industry);
}

// ---------- which model writes what ----------

/** The lanes that can write ideas: every lane in a sample run (all scripted), the connected ones in a live run. */
export function boardLanes(s: TankSession, statuses: readonly ProviderStatus[]): ProviderId[] {
  if (s.mode !== "live") return [...PROVIDER_IDS];
  const live = PROVIDER_IDS.filter((id) => statuses.find((p) => p.id === id)?.live);
  if (!live.length) throw new UserError("No model is connected, so no ideas can be made in this live run. Connect a model, or start a sample run.");
  return live;
}

export function assertBoardOpen(s: TankSession): void {
  const locked = lockReason("generate", s);
  if (locked) throw new UserError(locked);
}

export interface Slot {
  provider: ProviderId;
  domains: AnalogyDomain[]; // one idea per domain
  forms: ProductForm[]; // the familiar form for each idea, fixed here (never by the model)
  signals: ProductSignal[]; // the main sensing method for each idea, fixed here
  at: number[]; // each idea's position among the industry's new ideas (0, 1, 2)
  /** The antialgorithm seed for each idea (config/tank/antialgorithm.ts): a start point from outside the model's taste. */
  seeds: AntiSeed[];
  /** The TRIZ inventive principle for each idea (config/tank/triz.ts): resolve the brief's contradiction with it. */
  triz: TrizPrinciple[];
  /** The innovation type for each idea (101 Design Methods 1.7, Ten Types): different within an area. */
  innovation: InnovationType[];
}
export interface IndustryPlan {
  industry: Industry;
  slots: Slot[];
  /** The lane that writes the "obvious answer", or null when this area already has one. */
  obvious: ProviderId | null;
}

/** Distant domains (or forms, or signals) already used for ideas in this session (from the log). */
const usedOnBoard = (s: TankSession, key: "domains" | "forms" | "signals"): string[] =>
  s.events.filter((e) => e.type === "ideas_made" || e.type === "ideas_shuffled").flatMap((e) => ((e.detail as Partial<Record<typeof key, string[]>> | undefined)?.[key] ?? []));
export const usedBoardDomains = (s: TankSession) => usedOnBoard(s, "domains");
export const usedBoardForms = (s: TankSession) => usedOnBoard(s, "forms");
export const usedBoardSignals = (s: TankSession) => usedOnBoard(s, "signals");
/** Seed values (any axis) and main moves already used by the engine's ideas in this session, oldest first. */
const loggedMade = (s: TankSession, key: "seeds" | "moves" | "triz" | "innovation"): string[] =>
  s.events.filter((e) => e.type === "ideas_made" || e.type === "ideas_shuffled").flatMap((e) => ((e.detail as Partial<Record<typeof key, string[]>> | undefined)?.[key] ?? []));
export const usedSeedValues = (s: TankSession) => loggedMade(s, "seeds").flatMap((line) => line.split("; ").map((part) => part.split(": ").slice(1).join(": ")));
/** The antialgorithm's "escape becomes a default": the latest moves, which new ideas must not repeat. */
export const usedMoves = (s: TankSession, n = 12) => [...new Set(loggedMade(s, "moves"))].slice(-n);
/** TRIZ principles already handed out in this session (as trizLabel). */
export const usedTrizLabels = (s: TankSession) => loggedMade(s, "triz");
/** Innovation types already handed out in this session (by name), so the least used come first. */
export const usedInnovation = (s: TankSession) => loggedMade(s, "innovation");

export interface UsedAxes {
  domains: string[];
  forms: string[];
  signals: string[];
  seeds?: string[];
  triz?: string[];
  innovation?: string[];
}
const usedAxes = (s: TankSession): UsedAxes => ({ domains: usedBoardDomains(s), forms: usedBoardForms(s), signals: usedBoardSignals(s), seeds: usedSeedValues(s), triz: usedTrizLabels(s), innovation: usedInnovation(s) });

/**
 * Plan `count` new ideas for one area: a forced distant domain, a familiar form and a main sensing
 * method for each (all picked here, never by the model, and all different within the plan), spread
 * across the lanes so that more than one model contributes when more than one is connected.
 * Left to choose, models give every idea the same form and signal as a plain chat would.
 */
export function planIndustry(s: TankSession, industry: Industry, lanes: readonly ProviderId[], o: { count?: number; turn?: number; used?: readonly string[]; usedAxes?: Partial<UsedAxes>; rng?: Rng; seeds?: AntiSeed[]; triz?: TrizPrinciple[]; innovation?: InnovationType[] } = {}): IndustryPlan {
  const count = o.count ?? IDEAS_PER_INDUSTRY;
  const scripted = s.mode === "demo" && s.example ? EXAMPLE_BY_INDUSTRY[industry.id] : undefined;
  const firstTime = !(s.industries_seen ?? []).includes(industry.id);
  const rng = o.rng ?? Math.random;
  const domains = scripted && firstTime && count === IDEAS_PER_INDUSTRY ? scripted.domains.map((n) => domainByName(n)!) : pickDomains(ANALOGY_DOMAINS, o.used ?? o.usedAxes?.domains ?? usedBoardDomains(s), count, rng);
  // Picked after the domains, so the domains are the same as before for the same random source.
  const forms = pickDomains(PRODUCT_FORMS, o.usedAxes?.forms ?? usedBoardForms(s), count, rng);
  const signals = pickDomains(PRODUCT_SIGNALS, o.usedAxes?.signals ?? usedBoardSignals(s), count, rng);
  // Picked last, so the domains, forms and signals are the same as before for the same random source.
  // planIndustries hands them in, picked after every area's other picks, for the same reason.
  const seeds = o.seeds ?? pickAntiSeeds(count, o.usedAxes?.seeds ?? usedSeedValues(s), rng);
  const triz = o.triz ?? pickTriz(count, o.usedAxes?.triz ?? usedTrizLabels(s), rng);
  const innovation = o.innovation ?? pickInnovationTypes(count, o.usedAxes?.innovation ?? usedInnovation(s), rng);
  const slots: Slot[] = [];
  domains.forEach((domain, k) => {
    const provider = lanes[((o.turn ?? 0) + k) % lanes.length];
    const slot = slots.find((x) => x.provider === provider);
    if (slot) {
      slot.domains.push(domain);
      slot.forms.push(forms[k]);
      slot.signals.push(signals[k]);
      slot.seeds.push(seeds[k]);
      slot.triz.push(triz[k]);
      slot.innovation.push(innovation[k]);
      slot.at.push(k);
    } else slots.push({ provider, domains: [domain], forms: [forms[k]], signals: [signals[k]], seeds: [seeds[k]], triz: [triz[k]], innovation: [innovation[k]], at: [k] });
  });
  return { industry, slots, obvious: obviousIdea(s, industry.id) ? null : lanes[(o.turn ?? 0) % lanes.length] };
}

/** Plans for several areas at once. Each area starts on a different lane, and no domain, form or signal is used twice (as far as the pools allow). */
export function planIndustries(s: TankSession, industries: readonly Industry[], lanes: readonly ProviderId[], rng?: Rng): IndustryPlan[] {
  const used = usedAxes(s);
  const placeholder: AntiSeed[] = []; // filled in below, once every area has its other picks
  const plans = industries.map((industry, turn) => {
    const plan = planIndustry(s, industry, lanes, { turn, usedAxes: used, rng, seeds: placeholder, triz: [], innovation: [] });
    for (const x of plan.slots) {
      used.domains.push(...x.domains.map((d) => d.name));
      used.forms.push(...x.forms.map((d) => d.name));
      used.signals.push(...x.signals.map((d) => d.name));
    }
    return plan;
  });
  for (const plan of plans) {
    // One type per idea of the area, all different within it (the slots share the area's ideas by position).
    const types = pickInnovationTypes(plan.slots.reduce((n, x) => n + x.domains.length, 0), used.innovation!, rng);
    for (const x of plan.slots) x.innovation = x.at.map((k) => types[k]);
    used.innovation!.push(...types.map((t) => t.name));
  }
  for (const plan of plans)
    for (const x of plan.slots) {
      x.seeds = pickAntiSeeds(x.domains.length, used.seeds!, rng);
      for (const seed of x.seeds) used.seeds!.push(...Object.values(seed));
      x.triz = pickTriz(x.domains.length, used.triz!, rng);
      used.triz!.push(...x.triz.map(trizLabel));
    }
  return plans;
}

/**
 * The second candidate for a slot (live runs keep the more novel of the two, idea by idea): the same
 * domains, forms and signals, with a different seed and TRIZ principle for each idea.
 */
export function variantSlot(s: TankSession, slot: Slot, rng?: Rng): Slot {
  const usedSeeds = [...usedSeedValues(s), ...slot.seeds.flatMap((x) => Object.values(x))];
  const usedTriz = [...usedTrizLabels(s), ...slot.triz.map(trizLabel)];
  return { ...slot, seeds: pickAntiSeeds(slot.domains.length, usedSeeds, rng), triz: pickTriz(slot.domains.length, usedTriz, rng) };
}

/** What became of one idea's two candidates: the one kept, the one dropped, and how far each sits from the plain answers. */
export interface CandidatePick {
  kept: string;
  dropped: string | null;
  kept_distance: number | null;
  dropped_distance: number | null;
}

/**
 * Idea by idea (both lists are in the slot's order), keep the candidate further from the plain answers.
 * `distance` is the cosine distance from the centre of the plain answers (null when it could not be
 * measured: then the first candidate is kept). A name already kept elsewhere loses to the other candidate.
 */
export function chooseCandidates<T extends { name: string }>(a: readonly T[], b: readonly T[] | null, distance: (x: T) => number | null, taken: readonly string[] = []): { replies: T[]; picks: CandidatePick[] } {
  const names = [...taken];
  const replies: T[] = [];
  const picks: CandidatePick[] = [];
  a.forEach((first, k) => {
    const second = b?.[k];
    const d1 = distance(first);
    const d2 = second ? distance(second) : null;
    const clash = (x: T) => names.some((n) => same(n, x.name));
    let keepSecond = !!second && d2 !== null && (d1 === null || d2 > d1);
    if (second && keepSecond && clash(second) && !clash(first)) keepSecond = false;
    if (second && !keepSecond && clash(first) && !clash(second)) keepSecond = true;
    const kept = keepSecond ? second! : first;
    const dropped = keepSecond ? first : (second ?? null);
    replies.push(kept);
    names.push(kept.name);
    picks.push({ kept: kept.name, dropped: dropped?.name ?? null, kept_distance: keepSecond ? d2 : d1, dropped_distance: dropped ? (keepSecond ? d1 : d2) : null });
  });
  return { replies, picks };
}

// ---------- what each model is asked ----------

/** As PlatformDraftOutput, but "kind" and "works_by" are handed to the model, not chosen by it. */
export const BoardDraftOutput = PlatformDraftOutput.extend({
  obvious: z.array(z.string()).describe("3 short names of the products a plain chat would suggest; none of your ideas may be one of these"),
  ideas: z.array(
    PlatformDraftOutput.shape.ideas.element.extend({
      description: z.string().describe("exactly 3 short sentences: what the AI does from the given signal; the rival it sits next to and how it differs; price and who wants it"),
      form: z.string().describe("1 or 2 sentences: the main solids and how they join, with 3 named key dimensions in mm"),
      kind: z.string().describe("the form given for this idea, copied exactly"),
      works_by: z.string().describe("the main sensing method given for this idea, copied exactly"),
      move: z.string().optional().describe("a few plain words naming this idea's main move away from the obvious answer (the move, not the product)"),
      contradiction: z.string().optional().describe("one sentence: the contradiction in this brief the idea resolves (making it better at X would make it worse at Y)"),
      triz_use: z.string().optional().describe("one sentence: how the given TRIZ principle resolves that contradiction, so the idea keeps both sides"),
      innovation: z.string().optional().describe("the innovation type given for this idea, copied exactly"),
    }),
  ),
});

// ---------- the plain chat answer (what a chatbot says when simply asked) ----------

/** The lane that answers the plain question: Claude when it is connected (it is the chat most people use), otherwise the first lane. */
export const plainChatLane = (lanes: readonly ProviderId[]): ProviderId => (lanes.includes("claude") ? "claude" : lanes[0]);

/** True when the stored plain chat answer is for the brief as it is now. */
export const plainChatFresh = (s: TankSession) => plainBaseline(s).length > 0;

/** The plain question, as typed into a chat window: the same prompt and question as the "Try a direct AI chat" box. */
export function plainChatJob(s: TankSession) {
  return {
    stage: "ideas:plain_chat",
    effort: QUICK,
    promptId: PROMPT_PLAIN_CHAT,
    vars: { question: defaultQuestion(s.brief) },
    schema: AskOutput,
    demo: () => ({ ideas: SAMPLE_ANSWERS.map(({ name, pitch, description, form }) => ({ name, pitch, description, form })) }),
    meta: { purpose: "off-limits for the board" },
  };
}

export function applyPlainChat(s: TankSession, a: { provider: ProviderId; model: string; demo: boolean; ideas: { name: string; pitch: string; form: string; description?: string }[]; now?: Date }): void {
  const at = (a.now ?? new Date()).toISOString();
  s.plain_chat = { question: defaultQuestion(s.brief), provider: a.provider, model: a.model, demo: a.demo, at, ideas: a.ideas.map(({ name, pitch, form, description }) => ({ name, pitch, form, description: description ?? "" })) } satisfies PlainChat;
  s.events.push({ at, type: "plain_chat", detail: { provider: a.provider, model: a.model, ideas: a.ideas.map((x) => x.name), demo: a.demo } });
}

/** How many plain answers the idea prompt lists as off-limits, at most. */
export const OFF_LIMITS_MAX = 14;

/**
 * The answers the board's ideas must not repeat: the plain chat answer, the owner's own "Try a
 * direct AI chat" answers (newest first) and the "what any AI suggests" ideas. One per name.
 */
export function offLimits(s: TankSession): { name: string; pitch: string; form: string }[] {
  const all = [
    ...(plainChatFresh(s) ? s.plain_chat!.ideas : []),
    ...[...(s.ask ?? [])].reverse().flatMap((r) => r.ideas),
    ...s.ideas.filter((x) => x.set === "baseline").map((x) => ({ name: x.name, pitch: x.pitch, form: x.form })),
  ];
  const out: typeof all = [];
  for (const x of all) if (!out.some((y) => same(y.name, x.name))) out.push(x);
  return out.slice(0, OFF_LIMITS_MAX);
}

const shortForm = (t: string) => {
  const one = t.replace(/\s+/g, " ").trim();
  return one.length > 90 ? `${one.slice(0, 90).replace(/\s+\S*$/, "")}...` : one;
};
export const offLimitsText = (s: TankSession): string => {
  const list = offLimits(s);
  return list.length ? list.map((x) => `- ${x.name}: ${x.pitch.trim()} (form: ${shortForm(x.form)})`).join("\n") : "(none yet: rely on your own list of obvious products)";
};

export interface BoardOutput {
  obvious?: string[];
  ideas: (IdeaReply & { domain?: string; principle?: string; kind?: string; works_by?: string })[];
}

/** The right number of ideas, different names not already used in the session, sensible sizes. The message goes back to the model on a retry. */
export function checkBoardIdeas(d: BoardOutput, want: number, taken: readonly string[] = []): string | null {
  if (d.ideas.length !== want) return `Return exactly ${want} idea${want === 1 ? "" : "s"} (you returned ${d.ideas.length}).`;
  const names = d.ideas.map((x) => x.name.trim().toLowerCase());
  if (names.some((n) => !n)) return "Every idea needs a name.";
  if (new Set(names).size !== names.length) return "Give each idea a different name.";
  for (const x of d.ideas)
    for (const key of ["length_mm", "width_mm", "height_mm"] as const)
      if (!(x[key] >= 5 && x[key] <= 2000)) return `"${x.name}" has ${key} = ${x[key]}. Every dimension must be between 5 and 2000 millimetres.`;
  const reused = d.ideas.find((x) => taken.some((t) => same(t, x.name)));
  if (reused) return `The name "${reused.name}" is already used by another idea in this session. Give that idea a new name of its own.`;
  return null;
}

export interface BoardJob {
  stage: string;
  promptId: string;
  vars: Record<string, string>;
  schema: z.ZodType<BoardOutput>;
  check: (d: BoardOutput) => string | null;
  demo: () => BoardOutput;
  meta: Record<string, unknown>;
  /** How hard the model thinks (src/lib/tank/speed.ts): QUICK, because the person is waiting. */
  effort: typeof QUICK;
}

const industryLine = (x: Industry) => `${x.name}. ${x.description}`;
const takenNames = (s: TankSession) => s.ideas.map((x) => x.name);

/** Ideas for one area from one lane: the brief, the what-if card, the persona and one forced distant domain per idea. */
export function areaIdeasJob(s: TankSession, industry: Industry, slot: Slot): BoardJob {
  const brief = s.brief!;
  const play = playText(brief);
  const taken = takenNames(s);
  const n = slot.domains.length;
  return {
    stage: "ideas:area",
    effort: QUICK, // on screen while the person waits (src/lib/tank/llm.ts)
    promptId: PROMPT_AREA_IDEAS,
    vars: {
      brief: briefText(brief),
      industry: industryLine(industry),
      whatif: play.provocation,
      persona: brief.persona ? play.persona : "(none chosen: skip this lens)",
      count: String(n),
      domains: slot.domains.map((d, k) => `Idea ${k + 1}: ${d.name} (for example: ${d.principle})\n  Form (kind): ${slot.forms[k].name}\n  Main signal (works_by): ${slot.signals[k].name}${slot.seeds?.[k] ? `\n  Seed: ${antiSeedText(slot.seeds[k])}` : ""}${slot.triz?.[k] ? `\n  ${trizText(slot.triz[k])}` : ""}${slot.innovation?.[k] ? `\n  ${innovationText(slot.innovation[k])}` : ""}`).join("\n"),
      avoid: offLimitsText(s),
      moves: usedMoves(s).map((m) => `- ${m}`).join("\n") || "(none yet)",
    },
    schema: BoardDraftOutput as unknown as z.ZodType<BoardOutput>,
    check: (d) => checkBoardIdeas(d, n, taken),
    // The scratch fields (obvious, principle, kind, works_by) are filled in too, so the sample answer has the shape a model's has.
    demo: () => ({
      obvious: [industry.sample.obvious],
      ideas: slot.domains.map((d, k) => {
        const idea = sampleIdea(s, industry, d, slot.at[k] ?? k, taken);
        return { domain: d.name, principle: `In ${lowerFirst(d.name)}, ${d.principle}.`, kind: slot.forms[k].name, works_by: slot.signals[k].name, move: `borrowed the logic of ${lowerFirst(d.name)}`, ...(slot.triz?.[k] ? { contradiction: "Capturing more of what the family says would make the device more intrusive.", triz_use: `${slot.triz[k].name}: ${slot.triz[k].hint}.` } : {}), ...(slot.innovation?.[k] ? { innovation: slot.innovation[k].name } : {}), ...idea };
      }),
    }),
    meta: { industry: industry.id, analogy_domains: slot.domains.map((d) => d.name), forms: slot.forms.map((d) => d.name), signals: slot.signals.map((d) => d.name), seeds: (slot.seeds ?? []).map(antiSeedText), triz: (slot.triz ?? []).map(trizLabel), innovation: (slot.innovation ?? []).map((t) => t.name), off_limits: offLimits(s).map((x) => x.name) },
  };
}

/** The "obvious answer" for one area: the plain brief and a plain request, on purpose. */
export function areaObviousJob(s: TankSession, industry: Industry): BoardJob {
  const taken = takenNames(s);
  return {
    stage: "ideas:obvious",
    effort: QUICK, // on screen while the person waits (src/lib/tank/llm.ts)
    promptId: PROMPT_AREA_OBVIOUS,
    vars: { brief: briefText(s.brief!), industry: industryLine(industry) },
    schema: BaselineIdeasOutput,
    check: (d) => checkBoardIdeas(d, 1, taken),
    demo: () => ({ ideas: [sampleObvious(s, industry, taken)] }),
    meta: { industry: industry.id, set: "baseline" },
  };
}

export type AugmentOutput = z.infer<typeof AugmentIdeaOutput>;
const NO_INSTRUCTION = "(none given: improve it in the way you judge most useful for this user)";

/** "Augment with AI": one improved version of one idea, with an optional one-line instruction. */
export function augmentJob(s: TankSession, idea: Idea, instruction: string | null) {
  const taken = s.ideas.filter((x) => x.id !== idea.id).map((x) => x.name);
  return {
    stage: "ideas:augment",
    effort: QUICK, // on screen while the person waits (src/lib/tank/llm.ts)
    promptId: PROMPT_AUGMENT,
    vars: {
      brief: briefText(s.brief!),
      industry: industryOf(s, idea.industry) ? industryLine(industryOf(s, idea.industry)!) : "(any kind of AI-native home device)",
      idea: `${ideaPromptText(idea)}${idea.analogy ? `\nAnalogy: ${idea.analogy}` : ""}`,
      instruction: instruction ?? NO_INSTRUCTION,
    },
    schema: AugmentIdeaOutput,
    check: (d: AugmentOutput) => checkBoardIdeas({ ideas: [d] }, 1, taken),
    demo: (): AugmentOutput => sampleAugment(idea, instruction, taken),
    meta: { idea: idea.id, instruction },
  };
}

// ---------- sample mode: scripted answers ----------

function words(b: Brief) {
  const who = clause(b.target_user).split(/\s*[(,;]|\s+(?:who|that|which)\s+/)[0].split(" ").slice(0, 9).join(" ");
  return { who: who || "the people in the brief", pain: clause(b.problem) || "the problem in the brief" };
}

const unique = (name: string, taken: readonly string[]) => {
  let out = name;
  for (let n = 2; taken.some((t) => same(t, out)); n++) out = `${name} ${n}`;
  return out;
};

const SAMPLE_DIMS: [number, number, number][] = [
  [120, 80, 40],
  [90, 90, 60],
  [160, 50, 35],
];

/** One sample idea: the hand-written one for this area and domain when there is one, otherwise built from the brief's words. */
export function sampleIdea(s: TankSession, industry: Industry, d: AnalogyDomain, k: number, taken: readonly string[]): IdeaReply & { analogy: string } {
  const scripted = s.example ? EXAMPLE_BY_INDUSTRY[industry.id] : undefined;
  const at = scripted ? scripted.domains.indexOf(d.name) : -1;
  if (scripted && at >= 0 && !taken.some((t) => same(t, scripted.ideas[at].name))) return scripted.ideas[at];
  const b = s.brief!;
  const p = words(b);
  const thing = industry.sample.things[k % industry.sample.things.length];
  const [l, w, h] = SAMPLE_DIMS[k % SAMPLE_DIMS.length];
  return {
    name: unique(`${d.demo.word} ${titleCase(thing)}`, taken),
    pitch: `A small AI device for the ${thing} that understands what happens there and acts on it for ${p.who}, built around ${d.demo.feature}.`,
    description: [
      `It belongs to ${lowerFirst(industry.name)}: it sits at the ${thing}, and it is always clear when it is listening or looking.`,
      `A small model on the device understands what is said or done there and turns it into something useful, a summary, an answer or the next step, which goes to work on the problem in the brief: ${p.pain}.`,
      `The idea borrows from ${lowerFirst(d.name)}, where ${d.principle}. Here that becomes ${d.demo.feature}.`,
      b.provocation ? `It takes your what-if literally: ${clause(b.provocation.text)}.` : "",
      b.persona ? `${b.persona.name} would recognise it: ${clause(b.persona.lens)}.` : "",
    ]
      .filter(Boolean)
      .join(" "),
    materials: ["Polypropylene housing in two parts", "Microphone and AI chip on a circuit board", `Moulded ${d.demo.word.toLowerCase()} part`],
    length_mm: l,
    width_mm: w,
    height_mm: h,
    form: `A rounded housing ${l} x ${w} x ${h} with a 2.5 wall and corner radius 10, an electronics pod ${Math.round(l * 0.5)} x ${Math.round(w * 0.6)} x ${Math.round(h * 0.5)} inside, and ${d.demo.feature}, about ${Math.round(l * 0.45)} long and 3 thick, on one side.`,
    analogy: `Borrowed from ${lowerFirst(d.name)}: ${d.principle}.`,
  };
}

/** The sample "obvious answer" for an area: the product any AI suggests. */
export function sampleObvious(s: TankSession, industry: Industry, taken: readonly string[]): IdeaReply {
  const scripted = s.example ? EXAMPLE_BY_INDUSTRY[industry.id] : undefined;
  if (scripted && !taken.some((t) => same(t, scripted.obvious.name))) return scripted.obvious;
  const p = words(s.brief!);
  const product = industry.sample.obvious;
  return {
    name: unique(product, taken),
    pitch: `A ${lowerFirst(product)} with a phone app, for ${p.who}.`,
    description: `A compact device with a microphone, a speaker and a companion phone app. A cloud AI assistant answers questions and sends summaries and alerts to the app. It is aimed at the problem in the brief: ${p.pain}.`,
    materials: ["ABS plastic housing", "Microphone, speaker and circuit board", "Power cable"],
    length_mm: 100,
    width_mm: 100,
    height_mm: 60,
    form: "A rounded box 100 x 100 x 60 with a 2.5 wall, corner radius 16, a status light window 8 across and a cable notch 12 wide.",
  };
}

const DEFAULT_STEP = "it now says, in one plain sentence, what it understood and why it acted, so the family can trust it and correct it";

/** The sample improved version: hand-written for a few example ideas, otherwise the same idea taken one step further. */
export function sampleAugment(idea: Idea, instruction: string | null, taken: readonly string[]): AugmentOutput {
  const base = { name: idea.name, pitch: idea.pitch, description: idea.description, materials: idea.materials, ...idea.dimensions, form: idea.form, analogy: idea.analogy ?? "" };
  const asked = instruction ? ` It also takes your instruction on board: ${clause(instruction)}.` : "";
  const scripted = EXAMPLE_AUGMENTS[idea.name];
  if (scripted && !taken.some((t) => same(t, scripted.name))) return { ...base, ...scripted, description: scripted.description + asked };
  const step = instruction ? clause(instruction) : DEFAULT_STEP;
  return {
    ...base,
    name: unique(`${idea.name.replace(/ Mark \d+$/, "")} Mark ${(idea.earlier?.length ?? 0) + 2}`, taken),
    description: `${idea.description} This version goes one step further: ${step}.`,
    change: instruction ? `Changed as you asked: ${step}.` : `Taken one step further: ${step}.`,
  };
}

// ---------- writing results into the session ----------

export interface MadeIdeas {
  industry: string;
  provider: ProviderId;
  model: string;
  demo: boolean;
  prompt_version: string;
  obvious: boolean;
  domains: string[];
  /** The forms and signals handed to the model (missing on results made before they were fixed in code). */
  forms?: string[];
  signals?: string[];
  /** The antialgorithm seeds handed to the model, one line each (missing before v1.5 of the ideas prompt). */
  seeds?: string[];
  /** The TRIZ principles handed to the model (as trizLabel), from v1.6 of the ideas prompt. */
  triz?: string[];
  /** The innovation types handed to the model (by name), from v1.7 of the ideas prompt. */
  innovation?: string[];
  /** Live runs: for each idea, the candidate kept and the one dropped (the more novel one is kept). */
  picks?: CandidatePick[];
  replies: IdeaReply[];
}
export interface BoardResult {
  made: MadeIdeas[];
  failed: { industry: string; provider: ProviderId; error: string }[];
}
interface Stamp {
  newId: () => string;
  now?: Date;
}

const brief = (x: Idea) => ({ id: x.id, name: x.name });
const named = (s: TankSession, id: string) => ({ id, name: industryOf(s, id)?.name ?? id });

/** The frameworks behind the k-th reply: what the engine handed the model, and what the model said it did with them. */
export function methodsOf(m: MadeIdeas, reply: IdeaReply, k: number): IdeaMethods | null {
  if (m.obvious) return null;
  const r = reply as IdeaReply & { move?: string; contradiction?: string; triz_use?: string; innovation?: string };
  const t = (x: string | undefined) => x?.trim() || undefined;
  const methods: IdeaMethods = {
    analogy: t(m.domains[k]),
    seed: t(m.seeds?.[k]),
    move: t(r.move),
    triz: t(m.triz?.[k]),
    contradiction: t(r.contradiction),
    triz_use: t(r.triz_use),
    innovation: t(m.innovation?.[k]) ?? t(r.innovation),
  };
  for (const key of Object.keys(methods) as (keyof IdeaMethods)[]) if (!methods[key]) delete methods[key];
  return Object.keys(methods).length ? methods : null;
}

function addIdeas(s: TankSession, m: MadeIdeas, a: Stamp, at: string): Idea[] {
  const ideas = m.replies.map((reply, k) => {
    const methods = methodsOf(m, reply, k);
    return {
      ...makeIdea(reply, { id: a.newId(), set: m.obvious ? "baseline" : "platform", op: "generate", driver: "model", provider: m.provider, model: m.model, demo: m.demo, created_at: at }),
      industry: m.industry,
      ...(methods ? { methods } : {}),
    };
  });
  s.ideas.push(...ideas);
  s.prompt_versions_used[m.obvious ? PROMPT_AREA_OBVIOUS : PROMPT_AREA_IDEAS] = m.prompt_version;
  return ideas;
}

/** How many ideas that left the board are kept for "Your choices" to put back (the oldest go first). */
export const ARCHIVE_MAX = 60;

/**
 * Take ideas out of the session (and out of the novelty measurement, which is then measured again).
 * A copy of each is kept in `ideas_archive`, so "Your choices" can put it back; the 3D model is
 * left out of the copy (it is large, and is made again when the idea is kept).
 */
function removeIdeas(s: TankSession, gone: readonly Idea[], why: ArchivedIdea["why"], at: string) {
  if (!gone.length) return;
  s.ideas = s.ideas.filter((x) => !gone.includes(x));
  if (s.novelty) for (const x of gone) delete s.novelty.points[x.id];
  const copies = gone.map((idea) => ({ idea: { ...idea, model3d: null, shortlisted: false }, removed_at: at, why }));
  s.ideas_archive = [...(s.ideas_archive ?? []).filter((a) => !gone.some((x) => x.id === a.idea.id)), ...copies].slice(-ARCHIVE_MAX);
}

/** The main move each idea reported (the antialgorithm's move log), for the run log. */
const movesOf = (m: MadeIdeas): string[] => m.replies.map((r) => (r as IdeaReply & { move?: string }).move?.trim() ?? "").filter(Boolean);

function logFailures(s: TankSession, result: BoardResult, at: string) {
  for (const f of result.failed) s.events.push({ at, type: "ideas_failed", detail: { industry: named(s, f.industry), provider: f.provider, error: f.error } });
}

/** What one area received, as a log entry: its ideas, its obvious answer, and the forced domains. */
function logMade(s: TankSession, industry: string, made: { m: MadeIdeas; ideas: Idea[] }[], at: string) {
  const mine = made.filter((x) => x.m.industry === industry);
  if (!mine.length) return;
  s.events.push({
    at,
    type: "ideas_made",
    detail: {
      industry: named(s, industry),
      ideas: mine.filter((x) => !x.m.obvious).flatMap((x) => x.ideas.map((idea) => ({ ...brief(idea), provider: idea.provider, model: idea.model }))),
      obvious_model: mine.filter((x) => x.m.obvious).map((x) => ({ provider: x.m.provider, model: x.m.model }))[0] ?? null,
      obvious: mine.filter((x) => x.m.obvious).flatMap((x) => x.ideas.map(brief))[0] ?? null,
      domains: mine.filter((x) => !x.m.obvious).flatMap((x) => x.m.domains),
      forms: mine.filter((x) => !x.m.obvious).flatMap((x) => x.m.forms ?? []),
      signals: mine.filter((x) => !x.m.obvious).flatMap((x) => x.m.signals ?? []),
      seeds: mine.filter((x) => !x.m.obvious).flatMap((x) => x.m.seeds ?? []),
      triz: mine.filter((x) => !x.m.obvious).flatMap((x) => x.m.triz ?? []),
      innovation: mine.filter((x) => !x.m.obvious).flatMap((x) => x.m.innovation ?? []),
      picks: mine.filter((x) => !x.m.obvious).flatMap((x) => x.m.picks ?? []),
      moves: mine.filter((x) => !x.m.obvious).flatMap((x) => movesOf(x.m)),
      demo: mine.every((x) => x.m.demo),
    },
  });
}

/**
 * Show four areas with their ideas: the first time ("start"), or in place of the four on screen
 * ("shuffle"). On a shuffle the ideas of the old areas go, except kept ideas (and anything the
 * Sharks have judged); obvious answers stay in the session as the yardstick for novelty.
 * Returns false when there was nothing to do (a second "start").
 */
export function applyIndustries(s: TankSession, a: Stamp & { reason: "start" | "shuffle"; industries: readonly string[]; result: BoardResult; custom?: readonly Industry[] }): boolean {
  if (a.reason === "start" && s.industries?.length) return false;
  const custom = (a.custom ?? []).filter((x) => a.industries.includes(x.id));
  if (custom.length) s.custom_industries = [...(s.custom_industries ?? []).filter((x) => !custom.some((c) => c.id === x.id)), ...custom];
  const at = (a.now ?? new Date()).toISOString();
  const before = s.industries ?? [];
  const board = s.ideas.filter((x) => x.set === "platform" && x.industry);
  const removed = a.reason === "shuffle" ? board.filter((x) => !isHeld(s, x)) : [];
  removeIdeas(s, removed, "shuffle_industries", at);
  s.industries = [...a.industries];
  s.industries_seen = [...(s.industries_seen ?? []), ...a.industries];
  s.events.push({
    at,
    type: "industries_shown",
    detail: {
      reason: a.reason,
      industries: a.industries.map((id) => named(s, id)),
      replaced: before.map((id) => named(s, id)),
      custom: custom.map((x) => ({ id: x.id, name: x.name })),
      removed: removed.map((x) => ({ ...brief(x), industry: x.industry })),
      kept: s.ideas.filter((x) => x.shortlisted).map(brief),
    },
  });
  const made = a.result.made.map((m) => ({ m, ideas: addIdeas(s, m, a, at) }));
  for (const id of a.industries) logMade(s, id, made, at);
  logFailures(s, a.result, at);
  return true;
}

/** "Add industry": one more industry on the board, with its ideas. False when it is already there. */
export function applyAddIndustry(s: TankSession, a: Stamp & { industry: Industry; custom: boolean; result: BoardResult }): boolean {
  if ((s.industries ?? []).includes(a.industry.id)) return false;
  const at = (a.now ?? new Date()).toISOString();
  if (a.custom) s.custom_industries = [...(s.custom_industries ?? []).filter((x) => x.id !== a.industry.id), a.industry];
  s.industries = [...(s.industries ?? []), a.industry.id];
  s.industries_seen = [...(s.industries_seen ?? []), a.industry.id];
  s.events.push({
    at,
    type: "industries_shown",
    detail: { reason: "add", industries: s.industries.map((id) => named(s, id)), added: named(s, a.industry.id), custom: a.custom ? [named(s, a.industry.id)] : [], replaced: [], removed: [], kept: s.ideas.filter((x) => x.shortlisted).map(brief) },
  });
  const made = a.result.made.map((m) => ({ m, ideas: addIdeas(s, m, a, at) }));
  logMade(s, a.industry.id, made, at);
  logFailures(s, a.result, at);
  return true;
}

/**
 * "Remove industry": it leaves the board and so do its ideas, except kept ideas (and anything the
 * Sharks have judged). Its obvious answer stays in the session as the yardstick for novelty, as in a
 * shuffle. At least one industry must stay. Returns the ideas that went, or null when nothing was removed.
 */
export function applyRemoveIndustry(s: TankSession, a: { industry: string; now?: Date }): Idea[] | null {
  const shown = s.industries ?? [];
  if (!shown.includes(a.industry) || shown.length < 2) return null;
  const at = (a.now ?? new Date()).toISOString();
  const gone = industryIdeas(s, a.industry).filter((x) => !isHeld(s, x));
  const kept = industryIdeas(s, a.industry).filter((x) => isHeld(s, x));
  removeIdeas(s, gone, "remove_industry", at);
  const was = named(s, a.industry);
  s.industries = shown.filter((id) => id !== a.industry);
  s.events.push({
    at,
    type: "industries_shown",
    detail: { reason: "remove", industries: s.industries.map((id) => named(s, id)), removed: gone.map((x) => ({ ...brief(x), industry: x.industry })), removedIndustry: was, replaced: [], custom: [], kept: kept.map(brief) },
  });
  return gone;
}

/** How many of an industry's ideas a removal would delete, and how many it would leave (kept or judged). */
export function removalEffect(s: TankSession, industry: string): { goes: number; stays: number } {
  const mine = industryIdeas(s, industry);
  const stays = mine.filter((x) => isHeld(s, x)).length;
  return { goes: mine.length - stays, stays };
}

/** "Shuffle ideas" in one area: its ideas that are not kept go, and the new ones take their place. */
export function applyShuffleIdeas(s: TankSession, a: Stamp & { industry: string; result: BoardResult }): void {
  const at = (a.now ?? new Date()).toISOString();
  const fresh = a.result.made.filter((m) => m.industry === a.industry && !m.obvious);
  if (!fresh.length) {
    logFailures(s, a.result, at);
    return; // nothing arrived: leave the ideas on screen as they are
  }
  const removed = industryIdeas(s, a.industry).filter((x) => !isHeld(s, x));
  removeIdeas(s, removed, "shuffle_ideas", at);
  const made = a.result.made.filter((m) => m.industry === a.industry).map((m) => ({ m, ideas: addIdeas(s, m, a, at) }));
  s.events.push({
    at,
    type: "ideas_shuffled",
    detail: {
      industry: named(s, a.industry),
      removed: removed.map(brief),
      kept: industryIdeas(s, a.industry).filter((x) => x.shortlisted).map(brief),
      ideas: made.filter((x) => !x.m.obvious).flatMap((x) => x.ideas.map((idea) => ({ ...brief(idea), provider: idea.provider, model: idea.model }))),
      domains: fresh.flatMap((m) => m.domains),
      forms: fresh.flatMap((m) => m.forms ?? []),
      signals: fresh.flatMap((m) => m.signals ?? []),
      seeds: fresh.flatMap((m) => m.seeds ?? []),
      triz: fresh.flatMap((m) => m.triz ?? []),
      innovation: fresh.flatMap((m) => m.innovation ?? []),
      picks: fresh.flatMap((m) => m.picks ?? []),
      moves: fresh.flatMap(movesOf),
      demo: fresh.every((m) => m.demo),
    },
  });
  logFailures(s, a.result, at);
}

/** How many new ideas a "Shuffle ideas" in this area needs: one for each idea that is not kept. */
export function shuffleCount(s: TankSession, industry: string): number {
  const held = industryIdeas(s, industry).filter((x) => isHeld(s, x)).length;
  return Math.max(0, IDEAS_PER_INDUSTRY - held);
}

/**
 * "Augment with AI": the improved version takes the idea's place (same id, same area, still kept
 * if it was kept) and the version it replaces is remembered in `idea.earlier`. The 3D model and the
 * novelty number belong to the old version, so both are cleared and made again.
 */
export function applyAugment(s: TankSession, a: { ideaId: string; instruction: string | null; reply: AugmentOutput; provider: ProviderId; model: string; demo: boolean; prompt_version: string; now?: Date; rework?: { from: "ideas" | "prototype" | "sharks"; scores: Record<string, number> | null; applied?: string[] } }): Idea | null {
  const idea = s.ideas.find((x) => x.id === a.ideaId);
  if (!idea) return null;
  const at = (a.now ?? new Date()).toISOString();
  const was: IdeaVersion = {
    name: idea.name,
    pitch: idea.pitch,
    description: idea.description,
    materials: idea.materials,
    dimensions: idea.dimensions,
    form: idea.form,
    analogy: idea.analogy,
    provider: idea.provider,
    model: idea.model,
    instruction: idea.earlier?.length ? idea.instruction : null,
    replaced_at: at,
    ...(a.rework ? { reworked_from: a.rework.from, scores: a.rework.scores, ...(a.rework.applied?.length ? { applied: a.rework.applied } : {}) } : {}),
  };
  const next = makeIdea(a.reply, { id: idea.id, set: idea.set, op: idea.op, driver: a.instruction ? "human" : "model", provider: a.provider, model: a.model, demo: a.demo, instruction: a.instruction, created_at: idea.created_at });
  Object.assign(idea, next, { industry: idea.industry ?? null, earlier: [...(idea.earlier ?? []), was], shortlisted: idea.shortlisted, planted: idea.planted, seed: idea.seed, pruned: idea.pruned, parents: idea.parents, card: idea.card, model3d: null });
  delete idea.open_model; // only sessions saved with the old shared "open" lane had it
  if (s.novelty) delete s.novelty.points[idea.id];
  s.prompt_versions_used[PROMPT_AUGMENT] = a.prompt_version;
  s.events.push({
    at,
    type: "idea_augmented",
    detail: { id: idea.id, ...(a.rework ? { from: a.rework.from, scores_before: a.rework.scores } : {}), industry: idea.industry ? named(s, idea.industry) : null, instruction: a.instruction, before: was.name, after: idea.name, change: idea.change, version: idea.earlier!.length + 1, provider: a.provider, model: a.model, demo: a.demo },
  });
  return idea;
}

/**
 * "Restore" in Your choices: ideas that left the board come back, as they were. An industry that is
 * no longer on the board comes back with them (with its obvious answer, which never left). An
 * industry shows IDEAS_PER_INDUSTRY ideas, so when it is full the ideas it holds that are not kept
 * make room, lowest novelty first; they are saved in turn, so nothing is ever lost. No model call.
 */
export function applyRestoreIdeas(s: TankSession, a: { ids: readonly string[]; now?: Date }): { restored: Idea[]; madeRoom: Idea[]; industriesBack: string[] } {
  const at = (a.now ?? new Date()).toISOString();
  const onBoard = new Set(s.ideas.map((x) => x.id));
  const wanted = a.ids
    .map((id) => (s.ideas_archive ?? []).find((x) => x.idea.id === id)?.idea)
    .filter((x): x is Idea => !!x && !onBoard.has(x.id) && !!x.industry);
  if (!wanted.length) throw new UserError("Those ideas are no longer saved, or are already back on the board. Reload the page to see the latest.");
  const byIndustry = new Map<string, Idea[]>();
  for (const idea of wanted) byIndustry.set(idea.industry!, [...(byIndustry.get(idea.industry!) ?? []), idea].slice(0, IDEAS_PER_INDUSTRY));
  const shown = s.industries ?? [];
  const back = [...byIndustry.keys()].filter((id) => !shown.includes(id));
  for (const id of back) if (!industryOf(s, id)) throw new UserError("That idea's industry can no longer be found, so it cannot come back.");
  if (shown.length + back.length > INDUSTRIES_MAX) throw new UserError(`The board holds up to ${INDUSTRIES_MAX} industries. Remove one first, then bring this back.`);
  const novelty = (x: Idea) => s.novelty?.points[x.id]?.index ?? 0;
  const madeRoom: Idea[] = [];
  for (const [industry, coming] of byIndustry) {
    const here = industryIdeas(s, industry);
    const over = here.length + coming.length - IDEAS_PER_INDUSTRY;
    if (over <= 0) continue;
    const free = here.filter((x) => !isHeld(s, x)).sort((x, y) => novelty(x) - novelty(y));
    if (free.length < over) throw new UserError(`Every place in ${industryOf(s, industry)?.name ?? industry} is kept. Take an idea there out of Kept first.`);
    madeRoom.push(...free.slice(0, over));
  }
  removeIdeas(s, madeRoom, "made_room", at);
  const restored = [...byIndustry.values()].flat().map((x) => ({ ...x }));
  s.industries = [...shown, ...back];
  s.ideas.push(...restored);
  s.ideas_archive = (s.ideas_archive ?? []).filter((x) => !restored.some((r) => r.id === x.idea.id));
  s.events.push({
    at,
    type: "ideas_restored",
    detail: { ideas: restored.map((x) => ({ ...brief(x), industry: named(s, x.industry!) })), made_room: madeRoom.map((x) => ({ ...brief(x), industry: x.industry })), industries_back: back.map((id) => named(s, id)) },
  });
  return { restored, madeRoom, industriesBack: back };
}

/**
 * "Go back" in Your choices: an idea returns to one of its earlier versions (the one replaced at
 * `replacedAt`). The version it leaves is saved as an earlier version in turn, so going back can
 * itself be undone. Like an augment, the 3D model and novelty number are made again. No model call.
 */
export function applyRevertIdea(s: TankSession, a: { ideaId: string; replacedAt: string; now?: Date }): Idea {
  const idea = s.ideas.find((x) => x.id === a.ideaId);
  if (!idea) throw new UserError("That idea is no longer on the board. Restore it first.");
  const earlier = idea.earlier ?? [];
  const k = earlier.findIndex((v) => v.replaced_at === a.replacedAt);
  if (k < 0) throw new UserError("That version is no longer saved. Reload the page to see the latest.");
  const at = (a.now ?? new Date()).toISOString();
  const v = earlier[k];
  const leaving: IdeaVersion = { name: idea.name, pitch: idea.pitch, description: idea.description, materials: idea.materials, dimensions: idea.dimensions, form: idea.form, analogy: idea.analogy, provider: idea.provider, model: idea.model, instruction: idea.instruction, replaced_at: at };
  Object.assign(idea, { name: v.name, pitch: v.pitch, description: v.description, materials: v.materials, dimensions: v.dimensions, form: v.form, analogy: v.analogy, provider: v.provider, model: v.model, instruction: v.instruction, change: null, driver: "human", model3d: null });
  idea.earlier = [...earlier.filter((_, i) => i !== k), leaving];
  if (s.novelty) delete s.novelty.points[idea.id];
  s.events.push({ at, type: "idea_reverted", detail: { id: idea.id, industry: idea.industry ? named(s, idea.industry) : null, from: leaving.name, to: idea.name } });
  return idea;
}

/**
 * The one summary line of the Ideas screen, or null before novelty is measured: how far the ideas
 * sit from the average answer, compared with the obvious answers. (Average answer = the centre of
 * the obvious answers. The ratio is the ideas' mean distance from it divided by the obvious answers'
 * own mean distance. Each industry has a different obvious answer, so the obvious answers are
 * varied among themselves by construction; distance from their centre is the fair yardstick.)
 */
export function distanceRatio(s: TankSession): number | null {
  const mine = s.novelty?.sets.platform?.mean_dist;
  const base = s.novelty?.baseline_radius;
  return mine && base && Number.isFinite(mine / base) ? mine / base : null;
}
export function spreadLine(s: TankSession): string | null {
  const ratio = distanceRatio(s);
  if (ratio === null) return null;
  const times = ratio >= 10 ? Math.round(ratio).toString() : ratio.toFixed(1);
  return ratio >= 1.05 ? `Your ideas sit ${times}× as far from the average answer as the obvious answers do.` : "Your ideas sit about as close to the average answer as the obvious answers do. Shuffle or augment to push them further.";
}
