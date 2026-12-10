// Stage 6: each Shark's case book and judging rules, from config/tank/shark-cases.json.
// - A case is a real, publicly reported pitch decision by the investor a Shark is modelled on:
//   product, when, what they did, the terms if public, the reason they gave (paraphrased), tags and
//   the page it was read on. Cases are never quoted and never invented.
// - A rule is this project's reading of the cases: on one lens, a feature of an idea (RULE_FEATURES
//   in ideaReading.ts) moves the score up or down, and the rule names the cases behind it.
// - A question is a pattern of tough question the record shows, with its cases.
// The live panel gives each Shark its rules and the few cases most like the ideas being judged
// ("Your record", recordText); the sample panel scores and writes from the same rules and cases.
// Pure: safe on the server, in the browser and in tests.
import * as bookFile from "../../../config/tank/shark-cases.json";
import { SHARK_DISCLAIMER, TANK_SHARKS } from "../../../config/tank/sharks";
import { ideaFeatures, ideaTags, isRuleFeature, RULE_FEATURES, type IdeaReading, type RuleFeature } from "./ideaReading";
import { LENS_IDS, type LensId } from "./types";

export const CASE_DECISIONS = ["backed", "passed", "offer_declined", "lost_out"] as const;
export type CaseDecision = (typeof CASE_DECISIONS)[number];
/** How a decision reads after the product's name: "Frywall was backed". */
export const DECISION_WORDS: Record<CaseDecision, string> = { backed: "backed", passed: "a pass", offer_declined: "an offer the founders turned down", lost_out: "an offer that lost to another Shark" };
/** For lists and the record panel. */
export const DECISION_LABEL: Record<CaseDecision, string> = { backed: "Backed", passed: "Passed", offer_declined: "Offer turned down", lost_out: "Lost to another Shark" };

/** The tags a case may carry. Retrieval matches an idea's tags (ideaTags) against these. */
export const CASE_TAGS = [
  "hardware", "gadget", "smart-home", "consumer-tech", "app-dependent", "subscription", "consumable", "camera", "microphone", "privacy", "sensor", "safety", "health-claim", "accuracy",
  "kitchen", "bathroom", "bedroom", "cleaning", "pets", "baby", "elderly", "retail-demo", "tv-shopping", "royalty", "licensing", "patent", "capital-heavy", "valuation", "e-commerce",
  "direct-to-consumer", "brand", "founder", "story", "mass-market", "problem-solver", "price", "margin", "manufacturing", "competition", "wearable", "lighting", "security", "battery",
  "food", "drink", "fitness", "beauty", "apparel", "toy", "outdoor", "software",
] as const;

export interface SharkCase {
  id: string; // "<shark>-<product slug>"
  shark: string;
  investor: string; // the real investor whose decision this was
  product: string;
  what: string; // one sentence: what the product is
  year: string; // a year or a season, as the source gives it
  decision: CaseDecision;
  terms: string; // "" when not public or not a deal
  reason: string; // the reason given publicly, paraphrased; never a quote
  outcome: string; // what happened later, if the source says
  tags: string[];
  source: string;
  also_source?: string;
  graph_deal?: string; // the past_deal node in shark-graph.json, when this case is one of them
}
export interface SharkRule {
  id: string;
  shark: string;
  lens: LensId;
  feature: RuleFeature;
  effect: number; // points on the lens when the feature is present (-3 to +3)
  rule: string; // the rule in words
  why: string; // a clause true of every case it cites: "<case> was backed because <why>"
  cases: string[]; // case ids
}
export interface SharkQuestion {
  shark: string;
  pattern: string;
  cases: string[];
}
export interface CaseBook {
  meta: { title: string; version: string; grounded: true; disclaimer: string; note: string; researched: string; decisions: Record<CaseDecision, string>; features: string };
  cases: SharkCase[];
  rules: SharkRule[];
  questions: SharkQuestion[];
}

// ---------- validation ----------

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
export const isCaseUrl = (v: unknown): v is string => typeof v === "string" && /^https:\/\/[^\s/]+\.[^\s/]+\/?\S*$/.test(v);
const SHARK_IDS = TANK_SHARKS.map((s) => s.id as string);

/** Problems with one case, in words. Shared with scripts/import-shark-cases.mjs's rules. */
export function caseProblems(c: unknown): string[] {
  if (!isRecord(c)) return ["A case is not an object."];
  const where = isText(c.id) ? `Case "${c.id}"` : "A case";
  const out: string[] = [];
  if (!isText(c.id)) out.push("A case has no id.");
  if (!SHARK_IDS.includes(String(c.shark))) out.push(`${where} names an unknown Shark "${String(c.shark)}".`);
  for (const f of ["investor", "product", "year", "reason"]) if (!isText(c[f])) out.push(`${where} is missing "${f}".`);
  for (const f of ["what", "terms", "outcome"]) if (typeof c[f] !== "string") out.push(`${where} needs "${f}" (it may be empty).`);
  if (!(CASE_DECISIONS as readonly string[]).includes(String(c.decision))) out.push(`${where} has decision "${String(c.decision)}"; use ${CASE_DECISIONS.join(", ")}.`);
  if (!isCaseUrl(c.source)) out.push(`${where} has no source URL.`);
  if (c.also_source !== undefined && !isCaseUrl(c.also_source)) out.push(`${where} has a second source that is not a URL.`);
  if (!Array.isArray(c.tags) || !c.tags.length) out.push(`${where} has no tags.`);
  else for (const t of c.tags) if (!(CASE_TAGS as readonly string[]).includes(String(t))) out.push(`${where} has an unknown tag "${String(t)}".`);
  // A case is a paraphrase: a quotation mark around more than a few words is a quote.
  if (isText(c.reason) && /["“”][^"“”]{40,}["“”]/.test(c.reason)) out.push(`${where} quotes the investor at length; paraphrase the reason.`);
  return out;
}

/**
 * Every problem with a case book, in plain words. An empty list means it is sound: every case is
 * complete and sourced, ids are unique, every rule names a known feature and lens and at least one
 * case of its own Shark, and every Shark has cases, rules on all three lenses and questions.
 */
export function validateCaseBook(raw: unknown): string[] {
  if (!isRecord(raw) || !isRecord(raw.meta) || !Array.isArray(raw.cases) || !Array.isArray(raw.rules) || !Array.isArray(raw.questions)) return ["The case book needs meta, cases, rules and questions."];
  const problems: string[] = [];
  if (raw.meta.grounded !== true) problems.push("meta.grounded must be true.");
  if (raw.meta.disclaimer !== SHARK_DISCLAIMER) problems.push("meta.disclaimer must be the panel's disclaimer line, word for word.");
  const byId = new Map<string, Record<string, unknown>>();
  for (const c of raw.cases as unknown[]) {
    problems.push(...caseProblems(c));
    if (isRecord(c) && isText(c.id)) {
      if (byId.has(c.id)) problems.push(`Two cases share the id "${c.id}".`);
      byId.set(c.id, c);
    }
  }
  const ruleIds = new Set<string>();
  for (const r of raw.rules as unknown[]) {
    if (!isRecord(r) || !isText(r.id)) {
      problems.push("A rule has no id.");
      continue;
    }
    if (ruleIds.has(r.id)) problems.push(`Two rules share the id "${r.id}".`);
    ruleIds.add(r.id);
    if (!SHARK_IDS.includes(String(r.shark))) problems.push(`Rule "${r.id}" names an unknown Shark.`);
    if (!(LENS_IDS as readonly string[]).includes(String(r.lens))) problems.push(`Rule "${r.id}" has an unknown lens "${String(r.lens)}".`);
    if (!isRuleFeature(r.feature)) problems.push(`Rule "${r.id}" names an unknown feature "${String(r.feature)}".`);
    if (!Number.isInteger(r.effect) || r.effect === 0 || Math.abs(Number(r.effect)) > 3) problems.push(`Rule "${r.id}" needs an effect from -3 to 3, not 0.`);
    if (!isText(r.rule) || !isText(r.why)) problems.push(`Rule "${r.id}" needs the rule and the why in words.`);
    if (!Array.isArray(r.cases) || !r.cases.length) problems.push(`Rule "${r.id}" links to no case.`);
    else for (const id of r.cases) if (byId.get(String(id))?.shark !== r.shark) problems.push(`Rule "${r.id}" links to "${String(id)}", which is not one of its own Shark's cases.`);
  }
  for (const q of raw.questions as unknown[]) {
    if (!isRecord(q) || !isText(q.pattern) || !String(q.pattern).trim().endsWith("?")) problems.push("A question pattern must be a question ending in a question mark.");
    else if (!Array.isArray(q.cases) || !q.cases.length || q.cases.some((id) => byId.get(String(id))?.shark !== q.shark)) problems.push(`Question "${q.pattern}" must link to its own Shark's cases.`);
  }
  for (const id of SHARK_IDS) {
    const name = TANK_SHARKS.find((s) => s.id === id)!.name;
    const cases = (raw.cases as Record<string, unknown>[]).filter((c) => isRecord(c) && c.shark === id).length;
    if (cases < 12) problems.push(`${name} has ${cases} cases; needs at least 12.`);
    for (const lens of LENS_IDS) {
      const n = (raw.rules as Record<string, unknown>[]).filter((r) => isRecord(r) && r.shark === id && r.lens === lens).length;
      if (n < 3 || n > 5) problems.push(`${name} has ${n} ${lens} rules; needs 3 to 5.`);
    }
    if (!(raw.questions as Record<string, unknown>[]).some((q) => isRecord(q) && q.shark === id)) problems.push(`${name} has no question patterns.`);
  }
  return problems;
}

export function parseCaseBook(raw: unknown): CaseBook {
  const problems = validateCaseBook(raw);
  if (problems.length) throw new Error(`The Shark case book is not valid:\n- ${problems.join("\n- ")}`);
  return raw as CaseBook;
}

const FILE: unknown = (bookFile as { default?: unknown }).default ?? bookFile;
let loaded: CaseBook | null = null;
/** The case book, checked once on first use. */
export const loadCaseBook = (): CaseBook => (loaded ??= parseCaseBook(FILE));

// ---------- one Shark's record ----------

export interface SharkRecord {
  id: string;
  cases: SharkCase[];
  rules: SharkRule[];
  questions: SharkQuestion[];
}
export function sharkRecord(id: string, book: CaseBook = loadCaseBook()): SharkRecord {
  return { id, cases: book.cases.filter((c) => c.shark === id), rules: book.rules.filter((r) => r.shark === id), questions: book.questions.filter((q) => q.shark === id) };
}
export const caseById = (id: string, book: CaseBook = loadCaseBook()): SharkCase | undefined => book.cases.find((c) => c.id === id);

/** The rules of one Shark that apply to an idea, strongest first. */
export function firedRules(sharkId: string, r: IdeaReading, book: CaseBook = loadCaseBook()): SharkRule[] {
  const f = ideaFeatures(r);
  return book.rules.filter((x) => x.shark === sharkId && f.has(x.feature)).sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect));
}

/** A case agrees with a rule's direction when a rule that raises the score cites a deal that was made, and one that lowers it cites one that was not. */
export const agrees = (rule: Pick<SharkRule, "effect">, c: Pick<SharkCase, "decision">) => (rule.effect > 0) === (c.decision === "backed");

// ---------- retrieval ----------

const WORDS = (t: string) => new Set(t.toLowerCase().match(/[a-z]{4,}/g) ?? []);
const COMMON = new Set(["that", "with", "from", "this", "they", "their", "into", "when", "each", "more", "only", "home", "your", "what", "which", "about", "over", "than", "then", "also", "product", "products", "company", "sharks", "shark"]);

export interface ScoredCase {
  case: SharkCase;
  score: number;
  /** Why it was picked: shared tags, and the rules that cite it. */
  tags: string[];
  rules: string[];
}

/**
 * The cases from one Shark's book most like the ideas being judged: shared tags count 2 each, a
 * case cited by a rule that fires on one of the ideas counts 3, and shared words in the product and
 * reason count 1 each (at most 3). Scores add up over the ideas. Ties go to the order in the book.
 */
export function relevantCases(sharkId: string, readings: IdeaReading[], k = 5, book: CaseBook = loadCaseBook()): ScoredCase[] {
  const rec = sharkRecord(sharkId, book);
  const perIdea = readings.map((r) => ({ tags: ideaTags(r), fired: firedRules(sharkId, r, book), words: WORDS(`${r.name} ${r.what} ${r.part} ${r.host ?? ""}`) }));
  return rec.cases
    .map((c, order) => {
      const tags = new Set<string>();
      const rules = new Set<string>();
      let score = 0;
      const words = WORDS(`${c.product} ${c.what} ${c.reason}`);
      for (const p of perIdea) {
        const shared = c.tags.filter((t) => p.tags.has(t));
        shared.forEach((t) => tags.add(t));
        score += 2 * shared.length;
        const citing = p.fired.filter((r) => r.cases.includes(c.id));
        citing.forEach((r) => rules.add(r.id));
        score += 3 * citing.length;
        score += Math.min(3, [...p.words].filter((w) => !COMMON.has(w) && words.has(w)).length);
      }
      return { case: c, score, tags: [...tags], rules: [...rules], order };
    })
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, k)
    .map((x) => ({ case: x.case, score: x.score, tags: x.tags, rules: x.rules }));
}

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));
/** One case as a line of the prompt or the docs. */
export const caseLine = (c: SharkCase) =>
  `${c.product} (${c.year}; ${DECISION_LABEL[c.decision].toLowerCase()}${c.terms ? `, ${c.terms}` : ""}).${c.what ? ` ${c.what}` : ""} Reason given publicly, paraphrased: ${c.reason}`;

/**
 * The "Your record" block for the live prompt: the Shark's judging rules on each lens, the cases
 * from its book most like the ideas being judged, and its usual tough questions.
 */
export function recordText(sharkId: string, readings: IdeaReading[], book: CaseBook = loadCaseBook()): string {
  const rec = sharkRecord(sharkId, book);
  const name = TANK_SHARKS.find((s) => s.id === sharkId)?.name ?? sharkId;
  const picked = relevantCases(sharkId, readings, 5, book);
  const byLens = LENS_IDS.map((lens) => {
    const rules = rec.rules.filter((r) => r.lens === lens);
    return [`${lens[0].toUpperCase()}${lens.slice(1)}:`, ...rules.map((r) => `- [${r.id}] ${r.rule} (${signed(r.effect)}; looks for: ${RULE_FEATURES[r.feature].label.toLowerCase()}; from ${r.cases.map((id) => caseById(id, book)?.product ?? id).join(", ")})`)].join("\n");
  });
  return [
    `YOUR RECORD: ${name.toUpperCase()}'S JUDGING RULES AND CASES`,
    `These rules are this panel's reading of the public record ${name} is modelled on. Each one names the real pitch decisions behind it. Apply them: when an option has what a rule looks for, move that lens by about the points shown and say why.`,
    "",
    ...byLens,
    "",
    `The ${picked.length} cases from the record most like today's options (real decisions; the reasons are paraphrased from the sources, not quotes):`,
    ...picked.map((p) => `- ${caseLine(p.case)}`),
    "",
    `${name}'s usual tough questions (patterns; ask one that fits the option, in your own words):`,
    ...rec.questions.map((q) => `- ${q.pattern}`),
  ].join("\n");
}

/** Counts for the record panel and the docs. */
export function caseStats(book: CaseBook = loadCaseBook()) {
  const per = Object.fromEntries(TANK_SHARKS.map((s) => [s.id, { cases: book.cases.filter((c) => c.shark === s.id).length, rules: book.rules.filter((r) => r.shark === s.id).length }]));
  const sources = new Set(book.cases.flatMap((c) => [c.source, c.also_source]).filter(Boolean)).size;
  return { cases: book.cases.length, rules: book.rules.length, questions: book.questions.length, sources, per, researched: book.meta.researched, version: book.meta.version };
}
