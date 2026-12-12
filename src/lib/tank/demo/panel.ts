// Stage 6, sample mode: scripted Shark evaluations that judge by each Shark's case book.
// Nothing here is random. An idea is read as AI hardware for the home (ideaReading.ts: what it
// senses, what moves, cloud or on the device, subscription, app, claims, power, parts against the
// brief's shelf price, whether it can be shown in seconds), then each Shark applies its own rules
// from config/tank/shark-cases.json:
// - every rule whose feature the idea has moves its lens by the rule's effect, from the Shark's
//   starting point; the home lens is then pushed off the middle (decisive);
// - each lens's reason names the strongest rule that fired there, in words about this idea;
// - the verdict cites one case from the Shark's own book behind its strongest rule, and the four
//   Sharks never cite the same product for the same idea;
// - the tough question is the Shark's question pattern closest to the rules that fired.
// The Contrarian's generic penalty still comes from the measured novelty index (demoPenalty).
// The Sharks speak as cartoon characters: nothing here is, or is written as, a statement by a real
// person, and a case is always introduced as "the record I am modelled on".
// Pure: safe on the server, in the browser and in tests.
import { TANK_SHARKS } from "../../../../config/tank/sharks";
import { clusterLabel, readIdea, type IdeaReading, type RuleFeature } from "../ideaReading";
import { lastRounds } from "../lastRound";
import { CONTRARIAN_ID, lensLabel, type SharkReply } from "../panel";
import { agrees, caseById, DECISION_WORDS, firedRules, loadCaseBook, sharkRecord, type SharkCase, type SharkRule } from "../sharkCases";
import { baselineIdeas, LENS_IDS, LENS_MAX, type Idea, type LensId, type PanelCallout, type PanelRank, type PanelSplit, type SharkEvaluation, type TankSession } from "../types";

export { clusterLabel, readIdea, type IdeaReading } from "../ideaReading";

type Eval = SharkReply["evaluations"][number];
type Scores = Record<LensId, number>;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t);
const NUM = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const num = (n: number) => NUM[n] ?? String(n);
const andList = (items: string[]) => (items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);
const an = (w: string) => `${/^[aeiou]/i.test(w) ? "an" : "a"} ${w}`;
const plural = (w: string) => (/(s|sh|ch|x)$/.test(w) ? `${w}es` : `${w}s`);
function hash(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return h >>> 0;
}
const SHARK_ORDER = TANK_SHARKS.map((s) => s.id as string);

// ---------- shared scoring ----------

/** The Contrarian's penalty: nothing above an index of about 70, then one point for every 5.5 the index falls (9 for a typical baseline idea at 20). */
export const demoPenalty = (index: number) => clamp(Math.round((70 - index) / 5.5), 0, 10);

/** A home lens is decisive: a score just above or below the middle is pushed off it, so only a true 6 stays in the middle. */
const decisive = (v: number) => clamp(v >= 7 ? v + 1 : v <= 5 ? v - 1 : v, 1, 10);

/** Where each Shark starts on each lens before its rules move it. */
const START: Record<string, Scores> = {
  parks: { desirability: 6, viability: 6, feasibility: 6 },
  bucks: { desirability: 5, viability: 6, feasibility: 6 },
  sparks: { desirability: 5, viability: 6, feasibility: 6 },
  snarks: { desirability: 5, viability: 6, feasibility: 7 },
};

export interface SharkJudgement {
  scores: Scores;
  stance: "in" | "out";
  /** The Contrarian's penalty (0 for the others). */
  penalty: number;
  fired: SharkRule[];
  /** The rule that decides each lens's reason: the strongest one that fired there. */
  lead: Partial<Record<LensId, SharkRule>>;
}

/** One Shark's scores for one idea, from its rules. */
export function judgeByRules(sharkId: string, r: IdeaReading): SharkJudgement {
  const fired = firedRules(sharkId, r);
  const home = TANK_SHARKS.find((s) => s.id === sharkId)?.home ?? [];
  const start = START[sharkId] ?? START.parks;
  const scores = Object.fromEntries(
    LENS_IDS.map((l) => {
      const v = clamp(start[l] + fired.filter((x) => x.lens === l).reduce((t, x) => t + x.effect, 0), 1, 10);
      return [l, (home as readonly string[]).includes(l) ? decisive(v) : v];
    }),
  ) as Scores;
  // The Contrarian does not doubt that a product everyone already makes can be built.
  if (sharkId === CONTRARIAN_ID && r.index <= 30) scores.feasibility = 9;
  const lead = Object.fromEntries(LENS_IDS.map((l) => [l, fired.find((x) => x.lens === l)]).filter(([, x]) => x)) as SharkJudgement["lead"];
  const penalty = sharkId === CONTRARIAN_ID ? demoPenalty(r.index) : 0;
  return { scores, fired, lead, penalty, stance: stanceOf(sharkId, scores, fired, penalty) };
}

// ---------- which case each Shark cites ----------

export interface Citation {
  rule: SharkRule;
  case: SharkCase;
}

/**
 * One citation per Shark per idea, or null when no rule fired. Each Shark looks at its rules from
 * its home lens outwards, strongest first, and at the cases behind each rule, preferring a case
 * that went the rule's way (a deal made for a rule that raises a score, a pass for one that lowers
 * it). For one idea, no two Sharks cite the same product; across ideas, a Shark repeats a case
 * only when it has no other.
 */
export function citations(readings: IdeaReading[], judged: Record<string, SharkJudgement[]>): Record<string, (Citation | null)[]> {
  const out: Record<string, (Citation | null)[]> = Object.fromEntries(SHARK_ORDER.map((id) => [id, []]));
  const usedBy = new Map<string, Set<string>>(SHARK_ORDER.map((id) => [id, new Set()]));
  readings.forEach((_, k) => {
    const taken = new Set<string>(); // products cited for this idea
    for (const sharkId of SHARK_ORDER) {
      const j = judged[sharkId][k];
      const home = (TANK_SHARKS.find((s) => s.id === sharkId)?.home ?? []) as readonly string[];
      // A generic idea is cited for being generic before anything else; otherwise the Shark cites
      // a rule that points the way it decided (up for "in", down for "out"), home lens first.
      const rank = (x: SharkRule) => (x.feature === "generic" ? 4 : 0) + ((x.effect > 0) === (j.stance === "in") ? 2 : 0) + (home.includes(x.lens) ? 1 : 0);
      const rules = [...j.fired].sort((a, b) => rank(b) - rank(a) || Math.abs(b.effect) - Math.abs(a.effect));
      const options: Citation[] = [];
      for (const rule of rules) {
        const cases = rule.cases.map((id) => caseById(id)!).filter(Boolean);
        options.push(...[...cases.filter((c) => agrees(rule, c)), ...cases.filter((c) => !agrees(rule, c))].map((c) => ({ rule, case: c })));
      }
      const free = options.filter((o) => !taken.has(o.case.product));
      const unused = (o: Citation) => !usedBy.get(sharkId)!.has(o.case.id);
      const sameWay = (o: Citation) => (o.rule.effect > 0) === (j.stance === "in") || o.rule.feature === "generic";
      // A fresh case that points the way the Shark decided; else a repeat that does; else anything fresh.
      const fresh = free.find((o) => sameWay(o) && unused(o)) ?? free.find(sameWay) ?? free.find(unused) ?? free[0] ?? null;
      if (fresh) {
        taken.add(fresh.case.product);
        usedBy.get(sharkId)!.add(fresh.case.id);
      }
      out[sharkId].push(fresh);
    }
  });
  return out;
}

/** The citation as one sentence. The case is introduced as the record the cartoon is modelled on, never as the person's words. */
export function citeSentence(c: Citation, name: string): string {
  const { rule, case: x } = c;
  const why = rule.why;
  if (agrees(rule, x)) return rule.effect > 0 ? `In the record I am modelled on, ${x.product} was backed because ${why}, and ${name} has that too.` : `In the record I am modelled on, ${x.product} was ${DECISION_WORDS[x.decision]} (${why}), and ${name} has the same problem.`;
  return rule.effect < 0 ? `In the record I am modelled on, ${x.product} was backed even though ${why}, which is the part I would not repeat with ${name}.` : `In the record I am modelled on, ${x.product} was ${DECISION_WORDS[x.decision]} even though ${why}, so that alone will not carry ${name}.`;
}

// ---------- the reasons, in words about the idea ----------

interface Ctx {
  r: IdeaReading;
  label: string; // "smart check-in speaker": what the baseline ideas keep being
  slot: number; // picks a different wording when two Sharks, or two lenses, say the same thing
}
const sensesText = (r: IdeaReading) => (r.senses.length ? andList(r.senses.map(an)) : "no sensor I can name");
const actsText = (r: IdeaReading) => andList(r.acts.map(an));
const partsText = (r: IdeaReading) => `${num(r.parts)} listed part${r.parts === 1 ? "" : "s"}`;
const listens = (r: IdeaReading) => (r.camera && r.mic ? "a camera and a microphone" : r.camera ? "a camera" : "a microphone");
const money = (r: IdeaReading, v: number) => `${r.price?.currency ? `${r.price.currency} ` : ""}${v}`;
const shelf = (r: IdeaReading) => (r.price ? (r.price.low === r.price.high ? money(r, r.price.low) : `${money(r, r.price.low)} to ${r.price.high}`) : "");
const v = (c: Ctx, options: string[]) => options[c.slot % options.length];

/** One sentence per feature, about this idea. Several wordings where more than one Shark or lens uses the same feature. */
const SAY: Record<RuleFeature, (c: Ctx) => string> = {
  one_sentence_demo: ({ r }) => `${r.name} can be shown in a few seconds: ${r.what}, working on a counter with the sound off.`,
  needs_explaining: ({ r }) => `It takes ${r.pitchWords} words to say what ${r.name} is, and nothing in it can be seen working.`,
  everyday_problem: (c) => v(c, [`${c.r.name} deals with something that goes wrong every day, which is the best reason to buy a home product.`, `It is used every day against a real worry, so it earns its price quickly.`, `It answers a worry its buyer has every day.`, `It is used every day, which is rare for a gadget.`]),
  nice_to_have: (c) => v(c, [`${c.r.name} is pleasant to own, but I cannot name the problem it takes away.`, `Nobody pays twice for something they only like.`, `${c.r.name} is pleasant to own, and pleasant reads as a gimmick on a shelf.`, `It is a good product with no sharp reason to buy it this week.`]),
  replaces_conversation: ({ r }) => `${r.name} sends word so that nobody has to ask, and a message is a thin stand-in for a phone call.`,
  pricey: (c) =>
    v(c, [
      `${c.r.name} needs a price near the top of what a shopper pays on impulse${c.r.price ? `, ${shelf(c.r)}` : ""}, and above that they stop to think.`,
      c.r.price ? `A rough count of the parts is about ${money(c.r, c.r.partsCost)}, so ${c.r.name} has to sell near ${money(c.r, c.r.price.high)}, where a cheaper ordinary product already does most of the job.` : `A cheaper ordinary product already does most of what ${c.r.name} does.`,
      `The price ${c.r.name} needs is hard to explain to the person it is for.`,
    ]),
  installation: ({ r }) => `${r.name} needs ${an(r.install ?? "fitting")} before it works, and many buyers will not do that themselves.`,
  retail_ready: ({ r }) => `${cap(partsText(r))} in a small box with nothing to install: a store can stack it and show it working.`,
  consumable: ({ r }) => `Every ${(r.upkeep ?? "refill").replace(/s$/, "")} is a small repeat purchase that fits on the same shelf.`,
  repeat_revenue: ({ r }) => (r.subscription ? `A subscription means the money keeps coming after the box is sold.` : `Each ${(r.upkeep ?? "refill").replace(/s$/, "")} is bought again, so one customer pays more than once.`),
  one_time_purchase: ({ r }) => `One sale is the whole relationship: nothing in ${r.name} is ever bought again.`,
  subscription: () => `Asking for a monthly fee after the buyer has paid for the device is a hard sell.`,
  cloud_no_fee: () => `It leans on a cloud service with no fee, so every unit sold is a cost that keeps running.`,
  thin_margin: ({ r }) => (r.price ? `A rough count of the parts is about ${money(r, r.partsCost)} against a ${money(r, r.price.low)} shelf price: under four times cost, before shipping, returns and the store's cut.` : `The parts list leaves little margin at a home price.`),
  licensable_trick: (c) => v(c, [`The trick in ${c.r.name} is small enough for a ${c.r.host} maker to build in.`, `The clever part is the ${c.r.part} on the ${c.r.host}: the companies that already make ${plural(c.r.host ?? "appliance")} could license it and pay a royalty on every unit.`, `The trick in ${c.r.name} could be licensed to an existing ${c.r.host} maker, so the brand grows without owning a factory.`]),
  parts_light: (c) =>
    v(c, [
      `${cap(partsText(c.r))} and nothing that has to be invented: this can be in a box within a season.`,
      `Few parts, all off the shelf: I could get a factory quote this week.`,
      `Simple enough for a small team to make and ship now, so the real test is the people.`,
      `${cap(sensesText(c.r))} doing a job such parts already do well: unusual, not difficult.`,
    ]),
  parts_heavy: (c) => v(c, [`I count ${sensesText(c.r)}${c.r.acts.length ? `, plus ${actsText(c.r)}` : ""}: a lot still has to be built and proven before the first unit ships.`, `${cap(sensesText(c.r))}${c.r.acts.length ? ` and ${actsText(c.r)}` : ""}: each one is a supplier, a test and a way to fail.`, `Nothing like ${c.r.name} has reached a customer yet, and there is a lot still to build.`, `There is a lot in ${c.r.name} that has to work at once.`]),
  capital_heavy: (c) => v(c, [`${c.r.acts.length ? cap(actsText(c.r)) : "Its size"} means tooling and testing money before the first sale.`, `${c.r.acts.length ? cap(actsText(c.r)) : "Its size"} means tooling and testing money before the first sale, and that money comes back slowly.`, `It needs a factory before it needs a brand.`, `Making ${c.r.name} at scale means ${c.r.acts.length ? actsText(c.r) : "large parts"} that must work on the thousandth day: a manufacturing problem first.`]),
  safety_claim: (c) => v(c, [`It promises to deal with ${c.r.claim}, and a store will ask for proof before it goes on the shelf.`, `It has to prove it gets ${c.r.claim} right before anyone can sell it, and proof costs money.`, `It has to prove it gets ${c.r.claim} right before a buyer will trust it.`, `It claims to catch ${c.r.claim} with ${sensesText(c.r)}. If the reading is wrong once, the product is finished.`]),
  prevention_sell: ({ r }) => `Buyers rarely pay up front to prevent something like ${r.claim} that they think will not happen to them.`,
  trust_ask: ({ r }) => (r.claim ? `The brand would rest on a promise about ${r.claim} that nobody has checked yet.` : `${cap(listens(r))} in the home that sends what it picks up elsewhere is a trust problem before it is a product.`),
  hard_recognition: ({ r }) => `Recognising things from ${listens(r)} on a home-gadget chip is the hard part, and the pitch treats it as solved.`,
  cloud_camera: () => `A camera in every home and a cloud behind it is a business that needs a fortune to grow.`,
  battery_sensing: (c) => v(c, [`${c.r.name} runs on a battery, and a flat one ends the demonstration.`, `Batteries mean returns when they run flat.`, `Keeping ${c.r.name} charged is a chore the buyer did not sign up for.`, `${cap(sensesText(c.r))} on a battery: tell me how long it lasts before it becomes one more thing to charge.`]),
  patent_defence: () => `A patent is offered as the defence, and a patent does not stop a bigger company.`,
  named_buyer: (c) => v(c, [`${cap(c.r.who ?? "one buyer")} will recognise themselves in ${c.r.name}, and that is where a brand starts.`, `A clear buyer, ${c.r.who}, makes every marketing dollar go further.`]),
  warmth: ({ r }) => `There is warmth in ${r.name}, a story a buyer would tell without being asked.`,
  generic: (c) => v(c, [`On a product page ${c.r.name} is one more ${c.label}, and a shopper scrolls straight past it.`, `Every store already lists a ${c.label}, so ${c.r.name} can only compete on price.`, `There is no story in one more ${c.label}.`, `${c.r.name} joins a price war late, with nothing to fight with.`]),
  familiar_twist: ({ r, label }) => `${r.name} is a ${label} with one new trick, the ${r.part}.`,
  far_from_average: (c) => v(c, [`Less similar to reference products: ${c.r.name}.`, `${c.r.name} is less similar to reference products; test whether that difference supports its price.`, `Less similar to reference products: ${c.r.name}, which gives a buyer something to talk about.`, `Less similar to reference products: ${c.r.what}, so people would stop and look.`]),
};

/** What a Shark says on a lens where none of its rules fired. */
const QUIET: Record<string, Record<LensId, (r: IdeaReading) => string>> = {
  parks: {
    desirability: (r) => `${r.name} solves the problem, but nothing about it is something a shopper has to have.`,
    viability: (r) => `A home product at an ordinary price; it will sell if the box explains ${r.name} on the front.`,
    feasibility: (r) => `${cap(sensesText(r))} ${r.senses.length === 1 ? "has" : "have"} to work in every kind of home, not just the demonstration one.`,
  },
  bucks: {
    desirability: (r) => `People would pay for ${r.what}, but I want the price tested before the parts are ordered.`,
    viability: (r) => (r.price ? `A rough count of the parts is about ${money(r, r.partsCost)} against a ${shelf(r)} shelf price; the margin works if the factory quote holds.` : `The cost sheet works if the ${r.part} can be bought at a small-batch price.`),
    feasibility: (r) => `${cap(sensesText(r))} on one board is buildable; the cost is in making it reliable.`,
  },
  sparks: {
    desirability: (r) => `${r.name} works, but I cannot yet tell who it is for or what they would say about it.`,
    viability: () => `Without a named buyer, the marketing has to reach everyone, and that is expensive.`,
    feasibility: () => `Nothing here that a careful team could not build; the question is who is building it.`,
  },
  snarks: {
    desirability: (r) => `Some would want ${r.name}, and most would not notice it is different.`,
    viability: (r) => `Nobody can undercut a product they have not thought of, which buys ${r.name} a year, maybe two.`,
    feasibility: (r) => `${cap(sensesText(r))} doing a job such parts already do: I want to see it work on the thousandth day.`,
  },
};

/** What would change a Shark's mind, from the rule that hurt most. */
const FIX: Partial<Record<RuleFeature, string>> = {
  needs_explaining: "it fits in one sentence",
  installation: "it needs nothing but a plug",
  pricey: "the price is one a shopper pays without discussing it",
  safety_claim: "someone other than you has tested the claim",
  prevention_sell: "people want it every day, not only for the rare bad one",
  parts_heavy: "a working unit has reached a real customer",
  capital_heavy: "it can be built without a fortune",
  generic: "something about it is yours alone",
  subscription: "the monthly fee is gone",
  cloud_no_fee: "the cloud cost has income against it",
  thin_margin: "the parts cost a quarter of the shelf price",
  one_time_purchase: "there is something the customer buys again",
  trust_ask: "you can prove what it claims and what leaves the house",
  nice_to_have: "you can name the problem it takes away",
  replaces_conversation: "it brings people closer instead of standing in for a call",
  hard_recognition: "it recognises what it claims in a real home",
  cloud_camera: "it works without a camera reporting to the cloud",
  battery_sensing: "the power question is answered",
  patent_defence: "there is a defence apart from the patent",
  familiar_twist: "the trick is the whole product",
};
const fixFor = (j: SharkJudgement, home: readonly string[]) => {
  const worst = [...j.fired].filter((x) => x.effect < 0).sort((a, b) => Number(home.includes(b.lens)) - Number(home.includes(a.lens)) || a.effect - b.effect)[0];
  return (worst && FIX[worst.feature]) ?? "the numbers are on paper";
};

/** The question each Shark asks when none of its record applies. */
const STANDING: Record<string, string> = { parks: "Have strangers", bucks: "What does one unit cost", sparks: "When it gets hard", snarks: "If this works" };

/** The Shark's question pattern that shares the most cases with the rules that fired, the cited case first. */
function questionFor(sharkId: string, j: SharkJudgement, cite: Citation | null, salt: string): string {
  const qs = sharkRecord(sharkId, loadCaseBook()).questions;
  const firedCases = new Set(j.fired.flatMap((x) => x.cases));
  const score = (q: (typeof qs)[number]) => (cite && q.cases.includes(cite.case.id) ? 10 : 0) + q.cases.filter((id) => firedCases.has(id)).length;
  const best = Math.max(...qs.map(score));
  // Nothing in the record touches this idea: ask the Shark's standing question.
  if (best === 0) return qs.find((q) => q.pattern.startsWith(STANDING[sharkId] ?? ""))?.pattern ?? qs[0].pattern;
  const top = qs.filter((q) => score(q) === best);
  return top[hash(salt) % top.length].pattern;
}

// ---------- one Shark's voice ----------

interface Voice {
  r: IdeaReading;
  label: string;
  j: SharkJudgement;
  cite: Citation | null;
  penalty: number;
  pick: (slot: string, patterns: string[]) => string;
}

function verdictOf(sharkId: string, x: Voice, stance: "in" | "out"): string {
  const { r, j, cite, pick } = x;
  const home = (TANK_SHARKS.find((s) => s.id === sharkId)?.home ?? []) as readonly string[];
  const cited = cite ? ` ${citeSentence(cite, r.name)}` : "";
  const fix = fixFor(j, home);
  const has = (f: RuleFeature) => j.fired.some((y) => y.feature === f);
  if (sharkId === "parks") {
    const open = has("needs_explaining") ? `I needed the whole description to work out what ${r.name} is.` : `In one sentence, ${r.name} is ${r.what}.`;
    const close = stance === "in" ? pick("in", [`A shopper gets it before I finish the sentence, so I am in.`, `That is a product I can show and sell, so I am in.`, `Nobody would want to give it back, so I am in.`]) : `Come back when ${fix}; for now I am out.`;
    return `${open}${cited} ${close}`;
  }
  if (sharkId === "bucks") {
    const open = r.price ? `My rough count of the parts in ${r.name} is about ${money(r, r.partsCost)}, against a shelf price of ${shelf(r)}.` : `${r.name} has ${partsText(r)}, and every one of them is a cost before it is a sale.`;
    const close =
      stance === "in"
        ? has("licensable_trick") && r.host
          ? `I am in, if we license it to the ${r.host} makers for a royalty on every unit until my money is back.`
          : pick("in", [`I am in, for a royalty on each unit until my money is back, on a small first batch.`, `I can see when the money comes back, so I am in, on a small first batch.`])
        : `Call me when ${fix}; until then I am out.`;
    return `${open}${cited} ${close}`;
  }
  if (sharkId === "sparks") {
    const open = r.who ? `${cap(r.name)} is for ${r.who}, and I can hear what they would tell a friend about it.` : `I cannot yet picture the one person ${r.name} is for.`;
    const close = stance === "in" ? pick("in", [`Give me people who will own their mistakes and I am in.`, `I am in, and I want to meet whoever is running it.`, `There is a story here that sells without a discount, so I am in.`]) : `When ${fix}, I will listen; today I am out.`;
    return `${open}${cited} ${close}`;
  }
  // Snarks: names what the idea resembles before anything else.
  const p = x.penalty;
  const resembles = r.index <= 30 ? `Resembles the ${x.label} every store already lists.` : p >= 3 ? `Resembles a ${x.label} with one new trick, the ${r.part}.` : p > 0 ? `Resembles a ${x.label} from a distance.` : `Nothing I can name comes close.`;
  const close =
    p >= 8
      ? `${r.name} is that product again, so I am taking ${p} points off and I am out.`
      : p >= 3
        ? `The trick is not enough, so I am taking ${p} points off ${r.name} and I am out.`
        : stance === "in"
          ? pick("in", [`I went looking for the reason to say no to ${r.name} and did not find one, so I am in.`, `${r.name} does something I have not seen, with parts that can do it, so I am in.`])
          : `Until ${fix}, I am out.`;
  return `${resembles}${cited} ${close}`;
}

/** In or out, decided from the home lens first. */
function stanceOf(sharkId: string, s: Scores, fired: SharkRule[], penalty: number): "in" | "out" {
  const has = (f: RuleFeature) => fired.some((y) => y.feature === f);
  if (sharkId === "parks") return s.desirability >= 7 && s.viability >= 5 ? "in" : "out";
  if (sharkId === "bucks") return s.viability >= 7 && s.feasibility >= 4 ? "in" : "out";
  if (sharkId === "sparks") return s.desirability >= 7 && s.viability >= 5 ? "in" : "out";
  return penalty <= 1 && s.feasibility >= 6 && !has("cloud_camera") ? "in" : "out";
}

/** Picks one of several sentence patterns, never the same one twice in a row for one Shark. */
class Picker {
  private used = new Map<string, Set<number>>();
  private last = new Map<string, number>();
  constructor(private shark: string) {}
  pick(slot: string, name: string, patterns: string[]): string {
    const seen = this.used.get(slot) ?? new Set<number>();
    const last = this.last.get(slot);
    if (seen.size >= patterns.length) seen.clear();
    let k = hash(`${this.shark}:${slot}:${name}`) % patterns.length;
    while (seen.has(k) || (patterns.length > 1 && k === last)) k = (k + 1) % patterns.length;
    seen.add(k);
    this.used.set(slot, seen);
    this.last.set(slot, k);
    return patterns[k];
  }
}

// ---------- the panel in sample mode ----------

export interface SampleReading {
  readings: IdeaReading[];
  judged: Record<string, SharkJudgement[]>;
  cites: Record<string, (Citation | null)[]>;
  label: string;
}

/** Every Shark's judgement of every option, and who cites what. The same for every Shark's call, so the citations can be shared out. */
export function sampleReading(s: TankSession, options: Idea[]): SampleReading {
  const cluster = clusterLabel(baselineIdeas(s).map((i) => i.name));
  const readings = options.map((idea) => readIdea(idea, s, cluster));
  const judged = Object.fromEntries(SHARK_ORDER.map((id) => [id, readings.map((r) => judgeByRules(id, r))]));
  return { readings, judged, cites: citations(readings, judged), label: cluster.label };
}

/** One Shark's scripted reply for the options, in the shape the model is asked for. */
// ---------- the suggestion: what would raise a Shark's lowest score ----------

/** The fix for each rule that costs points, in the product's own terms. `k`: the Shark's place in the roster, for rules several Sharks share. */
const SUGGEST_FIX: Partial<Record<RuleFeature, (r: IdeaReading, label: string, k: number) => string>> = {
  needs_explaining: (r) => `Cut ${r.name} down to the one thing a shopper can see it do in ten seconds, and put that sentence on the front of the box.`,
  nice_to_have: (r) => `Tie ${r.name} to one problem the household has every day, and drop every feature that does not serve it.`,
  replaces_conversation: (r) => `Make ${r.name} start a conversation instead of replacing one, for example a nudge to call rather than a message instead of the call.`,
  pricey: (r) => `Take out the most expensive part of ${r.name}${r.part ? `, starting with the ${r.part},` : ""} so it can sell at an impulse price.`,
  installation: (r) => `Make ${r.name} work straight out of the box: freestanding or stick-on, with no wiring, drilling or fitting.`,
  one_time_purchase: (r) => `Give ${r.name} something the buyer comes back for, such as refills or swappable covers sold on the same shelf.`,
  subscription: (r) => `Drop the monthly fee for ${r.name}: run the AI on the device, or include the first year in the price.`,
  cloud_no_fee: (r) => `Run the model on the device so each ${r.name} sold stops costing money once it leaves the store.`,
  thin_margin: (r) => `Cut the parts list of ${r.name} to the one sensor that matters, so the shelf price is at least four times the parts.`,
  parts_heavy: (r) => `Strip ${r.name} back to one sensor and one output from off-the-shelf parts, and leave the rest for version two.`,
  capital_heavy: (r) => `Replace the moving parts in ${r.name} with a fixed design that needs no custom tooling for the first batch.`,
  safety_claim: (r) => `Drop the safety promise and make ${r.name} a helper that reminds, so it never has to guarantee ${r.claim ?? "the outcome"}.`,
  prevention_sell: (r) => `Sell ${r.name} on something it gives the household every day, not on the rare thing it prevents.`,
  trust_ask: (r) => `Keep everything ${r.name} picks up on the device, with a physical switch that visibly turns the sensing off.`,
  hard_recognition: (r) => `Have ${r.name} recognise one thing well in one place, and say exactly what on the box.`,
  cloud_camera: (r) => `Swap the camera in ${r.name} for a simpler sensor, such as weight or motion, so no picture ever leaves the home.`,
  battery_sensing: (r) => `Power ${r.name} from the mains, or make one charge last a year, so a flat battery never ends the demonstration.`,
  patent_defence: (r) => `Build the defence of ${r.name} around one named buyer and the brand, not a patent.`,
  generic: (r, label, k) =>
    [
      `Give ${r.name} one feature no ${label} has, and make it visible in the shape of the object, not only in an app.`,
      `Find the one part of ${r.name} that a ${label} maker would pay to license, and build the product around it.`,
      `Give ${r.name} a reason to exist that a buyer can say in one sentence, which no ${label} on the shelf can claim.`,
      `Throw out the ${label} and keep only the one thing ${r.name} does that nobody else does.`,
    ][k % 4],
  familiar_twist: (r, label) => `Make the ${r.part} the whole of ${r.name} instead of an extra on one more ${label}.`,
};
/** When no rule explains the low lens, the lens's own fix: one wording per Shark (roster order), so no two repeat each other. */
const LENS_FIX: Record<LensId, ((r: IdeaReading) => string)[]> = {
  desirability: [
    (r) => `Show ${r.name} doing its one job on the shelf, lit up or moving, so a shopper gets it without reading the box.`,
    (r) => `Name the one household ${r.name} is for and cut every feature that household would not pay for.`,
    (r) => `Give ${r.name} one moment a buyer would tell a friend about, and design the object around that moment.`,
    (r) => `Make ${r.name} solve a problem the buyer has every day instead of one they might have someday.`,
  ],
  viability: [
    (r) => `Fit ${r.name} in a small box that a store can stack and show working, with nothing to install.`,
    (r) => `Find a second sale in ${r.name}: a refill, an accessory, or a licence to a maker that already sells this kind of product.`,
    (r) => `Price ${r.name} for one named buyer and drop the parts that buyer would not pay for.`,
    (r) => `Cut ${r.name} to the parts that earn their cost, so the shelf price is at least four times the parts.`,
  ],
  feasibility: [
    (r) => `Build the first ${r.name} from parts a shopper already recognises, so the demonstration cannot fail.`,
    (r) => `Build the first ${r.name} from off-the-shelf parts only, so a factory can quote it this month.`,
    (r) => `Drop the hardest feature of ${r.name} until a prototype in a real home has proved it.`,
    (r) => `Have ${r.name} do one thing it can prove in a week of real use, and leave the rest for version two.`,
  ],
};

/** One Shark's suggestion for one idea: the fix for the rule that cost its lowest lens the most. */
export function suggestionFor(sharkId: string, j: Pick<SharkJudgement, "scores" | "fired">, r: IdeaReading, label: string, already: readonly string[] = []): string {
  const k = Math.max(0, SHARK_ORDER.indexOf(sharkId));
  const order = [...LENS_IDS].sort((a, b) => j.scores[a] - j.scores[b]);
  const fresh = (t: string) => !already.includes(t);
  // The rules that cost the lowest lens points, worst first; a fix the Shark already gave is skipped.
  for (const lens of order.filter((l) => j.scores[l] === j.scores[order[0]])) {
    const fixes = j.fired.filter((x) => x.lens === lens && x.effect < 0 && SUGGEST_FIX[x.feature]).sort((a, b) => a.effect - b.effect).map((x) => SUGGEST_FIX[x.feature]!(r, label, k));
    const fix = fixes.find(fresh);
    if (fix) return fix;
  }
  const variants = LENS_FIX[order[0]];
  for (let n = 0; n < variants.length; n++) {
    const t = variants[(k + n) % variants.length](r);
    if (fresh(t)) return t;
  }
  return LENS_FIX[order[0]][k % LENS_FIX[order[0]].length](r);
}

/** What an applied suggestion adds to the lens it was about: 2 up to a 6, then 1 (the last points are the hardest), never past 10. */
export const sampleGain = (score: number) => Math.max(0, Math.min(score <= 6 ? 2 : 1, LENS_MAX - score));

/** A Shark's judgement when it has judged this idea before: its last scores, plus sampleGain on the lens its applied suggestion was about. */
function anchored(sharkId: string, j: SharkJudgement, before: NonNullable<ReturnType<typeof lastRounds>[number]>): SharkJudgement {
  const scores = { ...before.scores };
  let penalty = before.penalty;
  if (before.applied) {
    scores[before.target] += sampleGain(scores[before.target]);
    if (sharkId === CONTRARIAN_ID) penalty = Math.max(0, penalty - 3);
  }
  return { ...j, scores, penalty, stance: stanceOf(sharkId, scores, j.fired, penalty) };
}

export function demoSharkReply(s: TankSession, sharkId: string, options: Idea[]): SharkReply {
  const { readings, judged, cites, label: clusterName } = sampleReading(s, options);
  const id = SHARK_ORDER.includes(sharkId) ? sharkId : "parks";
  const picker = new Picker(id);
  const slotBase = SHARK_ORDER.indexOf(id);
  // Judging again: each Shark starts from its own last scores (src/lib/tank/lastRound.ts), and a
  // version that applied its suggestion gains on the lens the suggestion was about (sampleGain).
  const last = lastRounds(s, id, options);
  return {
    evaluations: readings.map((r, k) => {
      // An idea that carries the cluster's own name would otherwise be told it "is a <its own name>".
      const label = r.name.toLowerCase() === clusterName ? "standard product in its category" : clusterName;
      const before = last[k];
      const gain = before?.applied ? sampleGain(before.scores[before.target]) : 0;
      const j = before ? anchored(id, judged[id][k], before) : judged[id][k];
      const cite = cites[id][k];
      const { penalty, stance } = j;
      const pick = (slot: string, patterns: string[]) => picker.pick(slot, r.name, patterns);
      const why = (lens: LensId) => {
        if (id === CONTRARIAN_ID && lens === "feasibility" && r.index <= 30) return "Of course it can be built. Everyone already builds it.";
        if (before?.applied && lens === before.target && gain > 0) return `Up from ${before.scores[lens]} to ${j.scores[lens]}: this version takes my suggestion${before.suggestion ? `, “${before.suggestion.replace(/[.\s]+$/, "")}”` : ""}.`;
        const rule = j.lead[lens];
        if (!rule) return QUIET[id][lens](r);
        // Variants are listed in roster order, so each Shark has its own wording; a Shark that leads two lenses with one feature moves on to the next.
        const repeats = LENS_IDS.slice(0, LENS_IDS.indexOf(lens)).filter((l) => j.lead[l]?.feature === rule.feature).length;
        return SAY[rule.feature]({ r, label, slot: slotBase + repeats });
      };
      const e: Omit<Eval, "option"> = {
        desirability: j.scores.desirability,
        desirability_why: why("desirability"),
        viability: j.scores.viability,
        viability_why: why("viability"),
        feasibility: j.scores.feasibility,
        feasibility_why: why("feasibility"),
        generic_penalty: penalty,
        stance,
        verdict: `${before?.applied && gain > 0 ? `${r.name} answers my point on ${lensLabel(before.target).toLowerCase()}, so that score goes up. ` : ""}${verdictOf(id, { r, label, j, cite, penalty, pick }, stance)}`,
        question: questionFor(id, j, cite, `${id}:${r.name}`),
        suggestion: suggestionFor(id, j, r, label, before?.suggestion ? [before.suggestion] : []),
      };
      return { option: k + 1, ...e };
    }),
  };
}

// ---------- the recommendation ----------

const TEST_FIRST: Record<LensId, (name: string) => string> = {
  desirability: (n) => `show a rough model of ${n} to five households that match the brief and count how many ask where to buy it`,
  viability: (n) => `price the parts for one ${n} at the first-batch quantity and check the total against the retail price in the brief`,
  feasibility: (n) => `build one working ${n} from off-the-shelf parts and run it in a real home for a week`,
};

export interface RecommendInput {
  ranking: PanelRank[];
  evaluations: SharkEvaluation[];
  splits: PanelSplit[];
  controlId: string | null;
  callouts?: PanelCallout[];
}

/** The scripted closing paragraph: why the top-ranked option, the main doubt, and what to test first. */
export function demoRecommendation(s: TankSession, { ranking, evaluations, splits, controlId }: RecommendInput): { rationale: string } {
  const nameOf = (id: string) => s.ideas.find((i) => i.id === id)?.name ?? "this idea";
  const sharkName = (id: string) => TANK_SHARKS.find((x) => x.id === id)?.name ?? id;
  const top = ranking[0];
  const name = nameOf(top.idea_id);
  const lenses = [...LENS_IDS].sort((a, b) => top.lens[b] - top.lens[a]);
  const [best, second] = lenses;
  const weakest = lenses[lenses.length - 1];
  const evs = evaluations.filter((e) => e.idea_id === top.idea_id);
  const doubter = [...evs].sort((a, b) => a.scores[weakest] - b.scores[weakest])[0];
  const split = splits.find((x) => x.idea_id === top.idea_id);
  const runner = ranking[1];
  const sharks = evs.length;

  const lead =
    controlId === top.idea_id
      ? `The baseline control came first: the platform ideas did not beat the obvious answer this time. ${name} leads on ${lensLabel(best).toLowerCase()} (${top.lens[best].toFixed(1)}) even after the Contrarian took ${top.penalty} point${top.penalty === 1 ? "" : "s"} off, which says the kept ideas need another round before any of them is worth a first batch.`
      : `It leads on ${lensLabel(best).toLowerCase()} (${top.lens[best].toFixed(1)}) and ${lensLabel(second).toLowerCase()} (${top.lens[second].toFixed(1)}), and ${top.ins === sharks ? `all ${num(sharks)} Sharks are in` : top.ins === 0 ? `none of the ${num(sharks)} Sharks is in` : `${num(top.ins)} of the ${num(sharks)} Sharks ${top.ins === 1 ? "is" : "are"} in`}${top.penalty ? `, even after the Contrarian took ${top.penalty} point${top.penalty === 1 ? "" : "s"} off for sitting close to the baseline` : ", with nothing taken off by the Contrarian"}.`;
  const doubt = doubter
    ? split
      ? ` The open argument is ${lensLabel(split.lens).toLowerCase()}: ${sharkName(split.low.shark_id)} gives it ${split.low.score} and ${sharkName(split.high.shark_id)} gives it ${split.high.score}.`
      : ` Its weakest lens is ${lensLabel(weakest).toLowerCase()} (${top.lens[weakest].toFixed(1)}), where ${sharkName(doubter.shark_id)} gives it ${doubter.scores[weakest]}.`
    : "";
  const test = ` Test that first: ${TEST_FIRST[split?.lens ?? weakest](name)}.`;
  const close = !runner ? " It was the only idea judged, so treat the score as a first reading, not a comparison." : runner.idea_id !== controlId && top.total - runner.total <= 2 ? (top.total - runner.total < 0.05 ? ` ${nameOf(runner.idea_id)} has the same total and is worth keeping alive.` : ` ${nameOf(runner.idea_id)} is only ${(top.total - runner.total).toFixed(1)} points behind and is worth keeping alive.`) : "";
  return { rationale: `${lead}${doubt}${test}${close}` };
}
