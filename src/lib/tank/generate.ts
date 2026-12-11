// Stage 3: one model lane, one set, exactly three ideas. This file is the pure part of the engine:
// the request checks, the run bookkeeping (pending -> ok / error), what each set is given, and the
// scripted demo answers. The route (src/app/api/tank/generate/route.ts) does the I/O around it:
// lock -> beginRun -> model call outside the lock -> lock -> finishRun / failRun.
// No "server-only" here, so tests can load it.
import { z } from "zod";
import { ANALOGY_DOMAINS, domainByName, type AnalogyDomain } from "../../../config/tank/analogy-domains";
import { briefText, playText } from "./brief";
import { clampMm, clause, lowerFirst } from "./demo/branches";
import { EXAMPLE_BASELINE, EXAMPLE_PLATFORM } from "./demo/example";
import { UserError } from "./errors";
import { lockReason } from "./flow";
import { makeIdea, type IdeaReply } from "./ideas";
import { pickDomains, usedDomains, type Rng } from "./seeds";
import { BaselineIdeasOutput, PROVIDER_IDS, PlatformIdeaOutput, providerInfo, type Brief, type GenRun, type Idea, type IdeaSet, type ProviderId, type ProviderStatus, type TankSession } from "./types";

export const IDEAS_PER_RUN = 3;
/** A pending run older than this is treated as lost (the server stopped, or the call hung) and may be started again. */
export const PENDING_LIMIT_MS = 5 * 60_000;
export const PROMPT_ID: Record<IdeaSet, string> = { baseline: "tank_baseline", platform: "tank_platform" };

// ---------- the request ----------

export interface GenerateRequest {
  id: string;
  provider: ProviderId;
  set: IdeaSet;
  force: boolean;
}

export function parseGenerate(body: unknown): GenerateRequest {
  const b = (body ?? {}) as Record<string, unknown>;
  if (typeof b.id !== "string" || !b.id) throw new UserError("Missing session id");
  if (!(PROVIDER_IDS as unknown[]).includes(b.provider)) throw new UserError(`Choose a model lane: ${PROVIDER_IDS.join(", ")}.`);
  if (b.set !== "baseline" && b.set !== "platform") throw new UserError("Choose a set: baseline or platform.");
  return { id: b.id, provider: b.provider as ProviderId, set: b.set, force: b.force === true };
}

/** Throws a message for the user when this lane cannot run: no brief, no provocation, or (in a live session) no connection. */
export function assertCanGenerate(s: TankSession, provider: ProviderId, statuses: readonly ProviderStatus[]): void {
  const locked = lockReason("generate", s);
  if (locked) throw new UserError(locked);
  if (s.mode !== "live") return;
  const status = statuses.find((p) => p.id === provider);
  if (!status?.live) throw new UserError(`${providerInfo(provider).label} is not available in this live run. ${status?.note ?? ""}`.trim());
}

// ---------- run bookkeeping ----------

export const findRun = (s: TankSession, provider: ProviderId, set: IdeaSet) => s.runs.find((r) => r.provider === provider && r.set === set) ?? null;

/** True when there is nothing to do: the run is finished (and not forced), or one is already on its way. */
export function runIsSettled(s: TankSession, provider: ProviderId, set: IdeaSet, force: boolean, now = Date.now()): boolean {
  const run = findRun(s, provider, set);
  if (!run) return false;
  if (run.status === "pending") return now - Date.parse(run.started_at) < PENDING_LIMIT_MS;
  return run.status === "ok" && !force;
}

/** An idea that something else still points at is never removed. */
function isKept(s: TankSession, idea: Idea): boolean {
  return (
    idea.planted ||
    idea.shortlisted ||
    s.ideas.some((i) => i.parents.includes(idea.id)) ||
    !!s.panel?.option_ids.includes(idea.id) ||
    s.panel?.control_id === idea.id ||
    s.winner?.idea_id === idea.id ||
    s.winner?.baseline_id === idea.id
  );
}

/**
 * Record a run as pending, replacing any earlier run for the same lane and set. With `force`, the
 * earlier run's ideas go too, except the ones that are planted, shortlisted, judged or have children.
 */
export function beginRun(s: TankSession, a: { provider: ProviderId; set: IdeaSet; force: boolean; model: string; domains: readonly string[]; now?: Date }): GenRun {
  const earlier = findRun(s, a.provider, a.set);
  if (earlier) {
    s.runs = s.runs.filter((r) => r !== earlier);
    if (a.force) {
      const gone = s.ideas.filter((i) => earlier.idea_ids.includes(i.id) && !isKept(s, i));
      if (gone.length) {
        s.ideas = s.ideas.filter((i) => !gone.includes(i));
        s.novelty = null; // measured on ideas that no longer exist: it has to be measured again
        s.shelf = null;
      }
    }
  }
  const run: GenRun = {
    provider: a.provider,
    set: a.set,
    status: "pending",
    model: a.model,
    demo: s.mode === "demo",
    started_at: (a.now ?? new Date()).toISOString(),
    finished_at: null,
    error: null,
    idea_ids: [],
    analogy_domains: a.set === "platform" ? [...a.domains] : [],
    prompt_version: null,
  };
  s.runs.push(run);
  return run;
}

/** The run this result belongs to, if it is still the one waiting. A newer run (a retry) wins over a late answer. */
const stillWaiting = (s: TankSession, started: GenRun) => {
  const run = findRun(s, started.provider, started.set);
  return run && run.status === "pending" && run.started_at === started.started_at ? run : null;
};

export function finishRun(s: TankSession, a: { run: GenRun; replies: readonly IdeaReply[]; ids: readonly string[]; model: string; demo: boolean; prompt_version: string; now?: Date }): boolean {
  const run = stillWaiting(s, a.run);
  if (!run) return false;
  const at = (a.now ?? new Date()).toISOString();
  const ideas = a.replies.map((reply, k) => makeIdea(reply, { id: a.ids[k], set: run.set, op: "generate", driver: "model", provider: run.provider, model: a.model, demo: a.demo, created_at: at }));
  s.ideas.push(...ideas);
  Object.assign(run, { status: "ok", model: a.model, demo: a.demo, idea_ids: ideas.map((i) => i.id), prompt_version: a.prompt_version, finished_at: at, error: null });
  s.prompt_versions_used[PROMPT_ID[run.set]] = a.prompt_version;
  s.events.push({ at, type: "ideas_generated", detail: { provider: run.provider, set: run.set, model: a.model, demo: a.demo, ideas: ideas.map((i) => i.name), analogy_domains: run.analogy_domains } });
  return true;
}

export function failRun(s: TankSession, a: { run: GenRun; message: string; now?: Date }): boolean {
  const run = stillWaiting(s, a.run);
  if (!run) return false;
  const at = (a.now ?? new Date()).toISOString();
  Object.assign(run, { status: "error", error: a.message, finished_at: at });
  s.events.push({ at, type: "generation_failed", detail: { provider: run.provider, set: run.set, error: a.message } });
  return true;
}

// ---------- what each set is given ----------

/** The three domains forced on a platform run in the scripted example, so they match the hand-written ideas. */
export const EXAMPLE_DOMAINS: Record<ProviderId, string[]> = {
  claude: ["Letterpress printing", "Railway turntables", "Music boxes"],
  glm: ["Sailors' knots", "Hand looms", "Suspension bridges"],
  kimi: ["Canal locks", "The abacus", "Rain chains"],
};

/** Three different distant domains for a platform run, picked by the platform (never by the model). */
export function domainsForRun(s: TankSession, provider: ProviderId, rng: Rng = Math.random): AnalogyDomain[] {
  if (s.mode === "demo" && s.example) return EXAMPLE_DOMAINS[provider].map((n) => domainByName(n)!);
  return pickDomains(ANALOGY_DOMAINS, usedDomains(s, { provider, set: "platform" }), IDEAS_PER_RUN, rng);
}

/**
 * What a platform model must return. "obvious", "domain", "principle", "kind" and "works_by" are
 * scratch fields: they make the model name the common answer, commit to its analogy, and commit
 * to a different kind of object and a different working effect for each idea, before it writes
 * anything. Only the PlatformIdeaOutput fields are stored.
 */
export const PlatformDraftOutput = z.object({
  obvious: z.array(z.string()).describe("the 3 to 5 products most people would suggest for this brief; none of your ideas may be one of these"),
  ideas: z.array(
    z.object({
      domain: z.string().describe("the distant domain assigned to this idea, copied exactly"),
      principle: z.string().describe("one sentence: the working principle borrowed from that domain, and how it works there"),
      kind: z.string().describe("2 or 3 words: what kind of object this is (for example: a wall hook, a floor mat, a sleeve, a clip, a tray). Different for each of your three ideas, and not the kind of any 'obvious' product"),
      works_by: z.string().describe("2 to 5 words: the one physical effect that does the work (for example: capillary wicking, a tipping balance, spring tension). Different for each of your three ideas"),
      ...PlatformIdeaOutput.shape,
    }),
  ),
});

export interface GenOutput {
  obvious?: string[];
  ideas: (IdeaReply & { domain?: string; principle?: string; kind?: string; works_by?: string })[];
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Exactly three ideas, different names, sensible sizes; for a platform reply, three different kinds
 * of object working in three different ways. `taken` holds the names already used in the session:
 * a new idea may not reuse one (two ideas with one name cannot be told apart by the Sharks or in the
 * report). The message goes back to the model on a retry.
 */
export function checkIdeas(d: GenOutput, taken: readonly string[] = []): string | null {
  if (d.ideas.length !== IDEAS_PER_RUN) return `Return exactly ${IDEAS_PER_RUN} ideas (you returned ${d.ideas.length}).`;
  const names = d.ideas.map((i) => i.name.trim().toLowerCase());
  if (names.some((n) => !n)) return "Every idea needs a name.";
  if (new Set(names).size !== names.length) return "Give each of the three ideas a different name.";
  for (const i of d.ideas)
    for (const key of ["length_mm", "width_mm", "height_mm"] as const)
      if (!(i[key] >= 5 && i[key] <= 2000)) return `"${i.name}" has ${key} = ${i[key]}. Every dimension must be between 5 and 2000 millimetres.`;
  const reused = d.ideas.find((i) => taken.some((t) => same(t, i.name)));
  if (reused) return `The name "${reused.name}" is already used by another idea in this session. Give that idea a new name of its own.`;
  for (const field of ["kind", "works_by"] as const) {
    const values = d.ideas.map((i) => i[field]).filter((v): v is string => typeof v === "string" && v.trim().length > 0);
    const twice = values.find((v, k) => values.some((w, j) => j < k && same(v, w)));
    if (twice) return `Two of your ideas have the same "${field}" (${twice}). The three ideas must be three different kinds of object that work in three different ways: replace one of them.`;
  }
  return null;
}

/** Put a platform reply in the order of the assigned domains (models sometimes swap them). Falls back to the order given. */
export function alignToDomains<T extends { domain?: string }>(ideas: readonly T[], domains: readonly string[]): T[] {
  const key = (t: string) => t.toLowerCase().replace(/[^a-z]/g, "");
  const left = [...ideas];
  const out: (T | null)[] = domains.map((d) => {
    const at = left.findIndex((i) => i.domain && (key(i.domain).includes(key(d)) || key(d).includes(key(i.domain) || "?")));
    return at >= 0 ? left.splice(at, 1)[0] : null;
  });
  return [...out.map((x) => x ?? left.shift()!), ...left].filter(Boolean);
}

export interface GenerationJob {
  stage: string;
  promptId: string;
  vars: Record<string, string>;
  schema: z.ZodType<GenOutput>;
  check: (d: GenOutput) => string | null;
  demo: () => GenOutput;
  meta: Record<string, unknown>;
}

/** Everything `callModel` needs for one lane and one set. BASELINE gets the plain brief and nothing else. */
export function generationJob(s: TankSession, provider: ProviderId, set: IdeaSet, domains: readonly AnalogyDomain[]): GenerationJob {
  const brief = s.brief!;
  // Scripted sample ideas are written by hand and may share a plain name across lanes on purpose.
  const taken = s.mode === "demo" ? [] : s.ideas.map((i) => i.name);
  const common = { stage: `generate:${set}`, promptId: PROMPT_ID[set], check: (d: GenOutput) => checkIdeas(d, taken), demo: () => demoIdeas(s, provider, set, domains) };
  if (set === "baseline") return { ...common, vars: { brief: briefText(brief) }, schema: BaselineIdeasOutput, meta: { set } };
  const play = playText(brief);
  return {
    ...common,
    vars: {
      brief: briefText(brief),
      provocation: play.provocation,
      persona: brief.persona ? play.persona : "(none chosen: skip this lens)",
      domains: domains.map((d, k) => `Idea ${k + 1}: ${d.name} (for example: ${d.principle})`).join("\n"),
    },
    schema: PlatformDraftOutput,
    meta: { set, analogy_domains: domains.map((d) => d.name) },
  };
}

// ---------- demo answers ----------

/** The scripted answer for a lane: the hand-written example ideas, or ideas built from the brief's own words. */
export function demoIdeas(s: TankSession, provider: ProviderId, set: IdeaSet, domains: readonly AnalogyDomain[]): GenOutput {
  const brief = s.brief!;
  if (set === "baseline") return { ideas: s.example ? EXAMPLE_BASELINE[provider] : customBaselineIdeas(brief, provider) };
  const ideas = s.example ? EXAMPLE_PLATFORM[provider] : customPlatformIdeas(brief, provider, domains);
  const assigned = s.example ? EXAMPLE_DOMAINS[provider].map((n) => domainByName(n)!) : domains;
  return {
    obvious: (s.example ? EXAMPLE_BASELINE[provider] : customBaselineIdeas(brief, provider)).map((i) => i.name),
    ideas: ideas.map((idea, k) => ({
      domain: assigned[k]?.name ?? "",
      principle: assigned[k] ? `In ${lowerFirst(assigned[k].name)}, ${assigned[k].principle}.` : "",
      kind: idea.name,
      works_by: assigned[k] ? `borrowed from ${lowerFirst(assigned[k].name)}` : `idea ${k + 1}`,
      ...idea,
    })),
  };
}

/** The brief's own words, cut into phrases that fit inside a sentence. */
function phrases(b: Brief) {
  const who = clause(b.target_user)
    .split(/\s*[(,;]|\s+(?:who|that|which)\s+/)[0]
    .split(" ")
    .slice(0, 9)
    .join(" ");
  const limits = b.constraints.slice(0, 2).map(lowerFirst).join("; ");
  // The tightest size named in the constraints ("fits a 12 cm shelf") caps the width of every demo idea.
  const sizes = [...b.constraints.join(" ").matchAll(/(\d+(?:\.\d+)?)\s*(mm|cm)\b/gi)].map((m) => Number(m[1]) * (m[2].toLowerCase() === "cm" ? 10 : 1)).filter((n) => n >= 40 && n <= 600);
  return {
    who: who || "the people in the brief",
    pain: clause(b.problem) || "the problem in the brief",
    place: clause(b.context_of_use).split(/\s*[,;]\s*/)[0] || "the place named in the brief",
    limits: limits ? ` It keeps to the limits in the brief (${limits}).` : "",
    maxWidth: sizes.length ? Math.min(...sizes) : 2000,
  };
}

const LANE = PROVIDER_IDS; // the lane's position picks its wording, so the three lanes never return the same sentence

const GENERIC = [
  {
    names: ["Organiser Tray", "Everyday Caddy", "Simple Organiser"],
    pitch: (who: string) => [`A tidy organiser tray that gives ${who} one place for everything they need.`, `A handy caddy that keeps everything ${who} need together in one place.`, `A simple organiser for ${who}.`],
    body: "A moulded tray with three compartments and a raised lip. Everything has a fixed place, so it is quicker to find and harder to knock over.",
    materials: ["Recycled polypropylene", "Non-slip silicone feet"],
    dims: [240, 110, 45],
    form: (l: number, w: number, h: number) => `A rounded rectangular tray ${l} x ${w} x ${h} with a 2.5 wall, corner radius 12 and two internal dividers 2 thick.`,
  },
  {
    names: ["All-in-One Kit", "Starter Set", "Kit Box"],
    pitch: (who: string) => [`An all-in-one starter kit with the basics ${who} need, in one compact case.`, `A complete starter set for ${who}, with everything included in the box.`, `A box with a basic set of tools for ${who}.`],
    body: "A lidded case with shaped seats for a small set of basic accessories. It is easy to use straight out of the box and makes a simple gift.",
    materials: ["Polypropylene case", "Moulded insert", "Snap lid"],
    dims: [200, 120, 70],
    form: (l: number, w: number, h: number) => `A box ${l} x ${w} x ${h} with a 2 wall and a snap lid 12 tall, holding an insert with four seats of diameter 40.`,
  },
  {
    names: ["Compact Stand", "Adjustable Holder", "Basic Stand"],
    pitch: (who: string) => [`A compact, adjustable stand that keeps things upright and within reach for ${who}.`, `An adjustable holder that keeps things steady and close to hand for ${who}.`, `A stand that holds things upright for ${who}.`],
    body: "A weighted base with an angled cradle that adjusts to three positions. It keeps things steady, off the surface and close to hand.",
    materials: ["ABS plastic", "Weighted base", "Rubber grip pads"],
    dims: [130, 110, 120],
    form: (l: number, w: number, h: number) => `A base ${l} x ${w} x 15 with a cradle ${h - 15} tall, 3 thick, leaning back 12 degrees, on a three-notch hinge.`,
  },
];

/** BASELINE in demo mode: three obviously generic products for this user and problem. Every lane lands on the same three. */
export function customBaselineIdeas(b: Brief, provider: ProviderId): IdeaReply[] {
  const p = phrases(b);
  const lane = LANE.indexOf(provider);
  return GENERIC.map((g) => {
    const [l, wide, h] = g.dims.map((n) => clampMm(n * (1 + lane * 0.04)));
    const w = Math.min(wide, p.maxWidth);
    return {
      name: g.names[lane],
      pitch: g.pitch(p.who)[lane],
      description: `${g.body} It is aimed at the problem in the brief: ${p.pain}. It is sized for where it will be used: ${p.place}.${p.limits}`,
      materials: g.materials,
      length_mm: l,
      width_mm: w,
      height_mm: h,
      form: g.form(l, w, h),
    };
  });
}

const CARRIERS: Record<ProviderId, { noun: string; dims: [number, number, number]; form: (l: number, w: number, h: number) => string }[]> = {
  claude: [
    { noun: "cradle", dims: [150, 100, 110], form: (l, w, h) => `A cradle ${l} long, ${w} wide and ${h} tall with a 3 wall and a curved floor of radius 90.` },
    { noun: "rack", dims: [220, 90, 130], form: (l, w, h) => `A rack ${l} long, ${w} wide and ${h} tall with three bays 60 wide and a 2.5 wall.` },
    { noun: "dock", dims: [140, 110, 90], form: (l, w, h) => `A dock ${l} long, ${w} wide and ${h} tall with a 2.5 wall and a recessed seat 90 across.` },
  ],
  glm: [
    { noun: "station", dims: [180, 120, 100], form: (l, w, h) => `A base station ${l} long, ${w} wide and ${h} tall with a 3 wall and two seats of diameter 70.` },
    { noun: "caddy", dims: [160, 110, 120], form: (l, w, h) => `A caddy ${l} long, ${w} wide and ${h} tall with a 2.5 wall, an open top and a carry slot 80 by 22.` },
    { noun: "rail", dims: [320, 60, 80], form: (l, w, h) => `A rail ${l} long, ${w} wide and ${h} tall with a 3 wall and a slot 20 wide along its length.` },
  ],
  kimi: [
    { noun: "holder", dims: [110, 110, 130], form: (l, w, h) => `A round holder of diameter ${Math.min(l, w)} and height ${h} with a 2.5 wall.` },
    { noun: "tray", dims: [240, 110, 70], form: (l, w, h) => `A tray ${l} long, ${w} wide and ${h} tall with a 2.5 wall and corners of radius 12.` },
    { noun: "stand", dims: [120, 100, 160], form: (l, w, h) => `A stand ${l} long, ${w} wide and ${h} tall with a 3 wall and a back that leans 12 degrees.` },
  ],
};

/** PLATFORM in demo mode: three visibly less usual products, each built on its forced domain, the what-if and the persona. */
export function customPlatformIdeas(b: Brief, provider: ProviderId, domains: readonly AnalogyDomain[]): (IdeaReply & { analogy: string })[] {
  const p = phrases(b);
  return domains.slice(0, IDEAS_PER_RUN).map((d, k) => {
    const c = CARRIERS[provider][k % CARRIERS[provider].length];
    const [l, w, h] = [c.dims[0], Math.min(c.dims[1], p.maxWidth), c.dims[2]].map(clampMm);
    const word = d.demo.word;
    return {
      name: `${word} ${c.noun[0].toUpperCase()}${c.noun.slice(1)}`,
      pitch: `For ${p.who}: a ${c.noun} with ${d.demo.feature}.`,
      description: [
        `The idea borrows from ${lowerFirst(d.name)}, where ${d.principle}.`,
        `Built into the ${c.noun}, that principle goes to work on the problem in the brief: ${p.pain}.`,
        b.provocation ? `It takes the chosen what-if literally: ${clause(b.provocation.text)}.` : "",
        b.persona ? `${b.persona.name} would recognise it: ${clause(b.persona.lens)}.` : "",
        `It is sized for where it will be used: ${p.place}.${p.limits}`,
      ].filter(Boolean).join(" "),
      materials: ["Polypropylene body", `Moulded ${word.toLowerCase()} part`, "Silicone pads"],
      length_mm: l,
      width_mm: w,
      height_mm: h,
      form: `${c.form(l, w, h)} Joined to it: ${d.demo.feature}, about ${Math.round(l * 0.45)} long and 3 thick, on a 6 mm pivot or snap joint.`,
      analogy: `Borrowed from ${lowerFirst(d.name)}: ${d.principle}. Here that becomes ${d.demo.feature}.`,
    };
  });
}
