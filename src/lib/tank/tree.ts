// Stage 3b, the Idea Tree engine: iterate, mutate and merge. This file is the pure part: it checks
// the request, works out what to ask the model (planBranch) and adds the new ideas to the session
// (applyBranches). The route (src/app/api/tank/tree/route.ts) does the model calls in between,
// outside the session lock. Seeds are in seeds.ts. No "server-only" here, so tests can load it.
//
// Rules of the tree: any idea can be a parent (planted or not, pruned or not), every action adds
// a new idea, and nothing is ever deleted or overwritten.
import { TWISTS, type Twist } from "../../../config/tank/twists";
import { briefText } from "./brief";
import { demoBranches, demoMerge, scriptedTwistIds, type BranchReply } from "./demo/branches";
import { UserError } from "./errors";
import { DRIVER_LABEL, ideaPromptText, makeIdea } from "./ideas";
import { pickTwist, usedTwists, type Rng } from "./seeds";
import { PROVIDER_IDS, RULE_BREAK_KINDS, type Driver, type Idea, type ProviderId, type Provocation, type RuleBreakKind, type TankSession } from "./types";

export const DEFAULT_MERGE_NOTE = "Blend these two into one hybrid that keeps the strongest mechanism of each.";
const NOT_FOUND = "That idea could not be found. Reload the page and try again.";

// ---------- the request ----------

export type TreeRequest =
  | { id: string; action: "seed" }
  | { id: string; action: "iterate"; ideaId: string; instruction: string | null; card: unknown; providers: ProviderId[] | null }
  | { id: string; action: "mutate"; ideaId: string; providers: ProviderId[] | null }
  | { id: string; action: "merge"; ideaId: string; otherId: string; note: string | null; provider: ProviderId | null };

const text = (v: unknown, max = 600) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

function lanes(v: unknown): ProviderId[] | null {
  if (v === undefined || v === null) return null;
  const list = Array.isArray(v) ? v : [v];
  const bad = list.find((p) => !(PROVIDER_IDS as unknown[]).includes(p));
  if (bad !== undefined) throw new UserError(`Unknown model lane: ${String(bad)}. Use ${PROVIDER_IDS.join(", ")}.`);
  const unique = [...new Set(list as ProviderId[])];
  return unique.length ? unique : null;
}

export function parseTree(body: unknown): TreeRequest {
  const b = (body ?? {}) as Record<string, unknown>;
  if (typeof b.id !== "string" || !b.id) throw new UserError("Missing session id");
  const id = b.id;
  if (b.action === "seed") return { id, action: "seed" };
  if (b.action !== "iterate" && b.action !== "mutate" && b.action !== "merge") throw new UserError(`Unknown tree action: ${String(b.action)}`);
  if (typeof b.ideaId !== "string") throw new UserError(NOT_FOUND);
  if (b.action === "mutate") return { id, action: "mutate", ideaId: b.ideaId, providers: lanes(b.providers) };
  if (b.action === "merge") {
    if (typeof b.otherId !== "string") throw new UserError("Pick a second idea to merge with.");
    if (b.otherId === b.ideaId) throw new UserError("Pick two different ideas to merge.");
    return { id, action: "merge", ideaId: b.ideaId, otherId: b.otherId, note: text(b.note) || null, provider: lanes(b.provider)?.[0] ?? null };
  }
  const instruction = text(b.instruction);
  if (!b.card && instruction.length < 3) throw new UserError("Type the change you want (at least 3 characters), or pick a rule-break card.");
  return { id, action: "iterate", ideaId: b.ideaId, instruction: instruction.length >= 3 ? instruction : null, card: b.card ?? null, providers: lanes(b.providers) };
}

/** A rule-break card for a branch: one already in the session (by id), or a full card sent by the screen. */
export function resolveCard(s: TankSession, raw: unknown): Provocation | null {
  if (!raw) return null;
  const c = (typeof raw === "string" ? { id: raw } : raw) as Partial<Provocation>;
  const known = [...s.play.cards, ...(s.brief?.provocation ? [s.brief.provocation] : [])].find((x) => x.id === c.id);
  if (known) return known;
  if (text(c.title) && text(c.text)) {
    const kind = (RULE_BREAK_KINDS as readonly string[]).includes(String(c.kind)) ? (c.kind as RuleBreakKind) : "custom";
    return { id: text(c.id, 40) || `card_${Date.now().toString(36)}`, kind, title: text(c.title, 80), text: text(c.text, 400), source: c.source === "ai" ? "ai" : c.source === "user" ? "user" : "deck" };
  }
  throw new UserError("That rule-break card could not be found. Pick one of the cards shown, or type the change you want.");
}

// ---------- what the model is told about the tree ----------

const ideaOf = (s: TankSession, id: string) => {
  const idea = s.ideas.find((i) => i.id === id);
  if (!idea) throw new UserError(NOT_FOUND);
  return idea;
};

/** How an idea came about, oldest step first: what changed at each earlier step and who drove it. */
export function lineageText(s: TankSession, idea: Idea, maxSteps = 4): string {
  const chain: Idea[] = [];
  for (let cur: Idea | undefined = idea; cur && !chain.includes(cur); cur = s.ideas.find((i) => i.id === cur!.parents[0])) chain.unshift(cur);
  const root = chain[0];
  const lines = [
    root.op === "generate"
      ? `"${root.name}" was generated in the first round, ${root.set === "baseline" ? "from the plain brief" : "from the brief plus a rule-break, a persona and a forced analogy"}.`
      : `"${root.name}" is the earliest step on record.`,
  ];
  for (const step of chain.slice(1).slice(-maxSteps)) {
    const other = step.op === "merge" ? s.ideas.find((i) => i.id === step.parents[1])?.name : null;
    const how = step.op === "merge" ? `merged with "${other ?? "another idea"}"` : step.op === "mutate" ? "mutated by a random twist" : "iterated";
    const ask = step.card ? `card "${step.card.title}"${step.instruction ? `, ${step.instruction}` : ""}` : step.instruction;
    lines.push(`Then ${how} (${DRIVER_LABEL[step.driver].toLowerCase()}${ask ? `: ${ask}` : ""}) into "${step.name}"${step.change ? `. ${step.change}` : "."}`);
  }
  if (chain.length === 1) lines.push("Nothing has been changed since.");
  return lines.join("\n");
}

function siblingsText(s: TankSession, parent: Idea): string {
  const kids = s.ideas.filter((i) => i.parents.includes(parent.id));
  return kids.length ? kids.map((k) => `- ${k.name}: ${k.change ?? k.pitch}`).join("\n") : "(none yet)";
}

// ---------- the plan ----------

export interface BranchPlan {
  op: "iterate" | "mutate" | "merge";
  driver: Driver;
  parents: string[]; // idea ids
  instruction: string | null; // the typed change, the twist, or the merge note
  card: Provocation | null;
  /** One new idea per lane. Empty when no lane was asked for and the parent's own lane cannot be used: the route then picks one. */
  providers: ProviderId[];
  promptId: "tank_iterate" | "tank_merge";
  stage: string;
  vars: Record<string, string>;
  check: (d: BranchReply) => string | null;
  demo: (provider: ProviderId) => BranchReply;
  meta: Record<string, unknown>;
}

function checkBranch(parents: Idea[], taken: readonly string[]) {
  const used = new Set(taken.map((n) => n.trim().toLowerCase()));
  return (d: BranchReply): string | null => {
    const name = d.name.trim().toLowerCase();
    if (!name) return "The new idea needs a name.";
    if (parents.some((p) => p.name.trim().toLowerCase() === name)) return `Give the new idea its own name, not the parent's name ("${d.name}").`;
    if (used.has(name)) return `The name "${d.name}" is already taken by another idea in this tree. Choose a different name.`;
    for (const key of ["length_mm", "width_mm", "height_mm"] as const) if (!(d[key] >= 5 && d[key] <= 2000)) return `${key} is ${d[key]}. Every dimension must be between 5 and 2000 millimetres.`;
    if (d.change.trim().length < 3) return "Say in one sentence what changed from the parent and why.";
    return null;
  };
}

/**
 * Check a branch request against the session and work out what to ask.
 * `usable` = the lanes that can be called now (every lane in a demo session, the connected ones in a live session).
 */
export function planBranch(s: TankSession, req: Exclude<TreeRequest, { action: "seed" }>, ctx: { usable: readonly ProviderId[]; rng?: Rng }): BranchPlan {
  if (!s.brief) throw new UserError("Confirm your brief first.");
  const parent = ideaOf(s, req.ideaId);
  const taken = s.ideas.map((i) => i.name);
  const own = (asked: ProviderId[] | null) => asked ?? (ctx.usable.includes(parent.provider) ? [parent.provider] : []);
  const brief = briefText(s.brief);

  if (req.action === "merge") {
    const other = ideaOf(s, req.otherId);
    const note = req.note ?? DEFAULT_MERGE_NOTE;
    return {
      op: "merge",
      driver: "human",
      parents: [parent.id, other.id],
      instruction: note,
      card: null,
      providers: own(req.provider ? [req.provider] : null),
      promptId: "tank_merge",
      stage: "tree:merge",
      vars: { brief, first: ideaPromptText(parent), second: ideaPromptText(other), note },
      check: checkBranch([parent, other], taken),
      demo: (provider) => demoMerge(parent, other, req.note, provider, taken),
      meta: { op: "merge", parents: [parent.name, other.name] },
    };
  }

  let twist: Twist | null = null;
  let card: Provocation | null = null;
  let instruction: string | null = null;
  if (req.action === "mutate") {
    // In a demo session, twists with a hand-written branch for this parent come first.
    twist = pickTwist(TWISTS, usedTwists(s), ctx.rng, s.mode === "demo" ? scriptedTwistIds(parent, taken) : []);
    instruction = twist.text;
  } else {
    card = resolveCard(s, req.card);
    instruction = req.instruction;
  }
  const change =
    req.action === "mutate"
      ? `A random wild twist, picked by the platform. Take it literally: ${twist!.text}`
      : [card ? `Rule-break card "${card.title}": ${card.text}` : "", instruction ? `The person's instruction: ${instruction}` : ""].filter(Boolean).join("\n");

  const plan: BranchPlan = {
    op: req.action,
    driver: req.action === "mutate" ? "model" : card ? "rulebreak" : "human",
    parents: [parent.id],
    instruction,
    card,
    providers: own(req.providers),
    promptId: "tank_iterate",
    stage: `tree:${req.action}`,
    vars: { brief, parent: ideaPromptText(parent), lineage: lineageText(s, parent), siblings: siblingsText(s, parent), change },
    check: checkBranch([parent], taken),
    demo: (provider) => {
      const ask = { op: req.action, parent, instruction: req.action === "mutate" ? null : instruction, card, twist, taken };
      const lanesNow = plan.providers.includes(provider) ? plan.providers : [provider];
      return demoBranches(ask, lanesNow)[provider]!;
    },
    meta: { op: req.action, parent: parent.name, ...(twist ? { twist: twist.id } : {}), ...(card ? { card: card.id } : {}) },
  };
  return plan;
}

// ---------- applying the result ----------

export interface Grown {
  id: string; // from newId("i")
  provider: ProviderId;
  reply: BranchReply;
  model: string;
  demo: boolean;
  prompt_version: string;
}

/** Add the new branches to the newest copy of the session. Returns the ideas it added. */
export function applyBranches(s: TankSession, plan: BranchPlan, grown: readonly Grown[]): Idea[] {
  const parents = plan.parents.map((id) => s.ideas.find((i) => i.id === id));
  if (parents.some((p) => !p)) throw new UserError("The idea this branch grew from is no longer in the session. Try again from another idea.");
  const at = new Date().toISOString();
  // A branch is always drawn from its parent, so a parent that was not in the tree yet joins it.
  for (const p of parents as Idea[]) {
    if (p.planted) continue;
    p.planted = true;
    if (!p.parents.some((id) => s.ideas.find((i) => i.id === id)?.planted)) p.seed = true;
  }
  const added = grown.map((g) =>
    makeIdea(g.reply, { id: g.id, set: "platform", op: plan.op, driver: plan.driver, provider: g.provider, model: g.model, demo: g.demo, parents: plan.parents, instruction: plan.instruction, card: plan.card, planted: true, created_at: at }),
  );
  s.ideas.push(...added);
  added.forEach((idea, k) => {
    s.prompt_versions_used[plan.promptId] = grown[k].prompt_version;
    s.events.push({
      at,
      type: "branch_grown",
      detail: { op: plan.op, driver: plan.driver, driven_by: DRIVER_LABEL[plan.driver], provider: idea.provider, model: idea.model, demo: idea.demo, idea: idea.name, parents: (parents as Idea[]).map((p) => p.name), instruction: plan.instruction, card: plan.card?.title ?? null },
    });
  });
  return added;
}
