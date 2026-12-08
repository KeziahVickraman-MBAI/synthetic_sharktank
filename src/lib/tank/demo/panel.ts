// Stage 6, sample mode: scripted Shark evaluations that behave like the characters.
// Nothing here is random. Every score comes from the idea's measured novelty index and simple
// readings of its content as a piece of AI hardware for the home (what it senses, what moves,
// whether it needs the cloud or a subscription, what it claims, how it is powered and fitted),
// and every sentence mentions the idea's own features.
// Each Shark's rules follow the judging style in the knowledge graph (config/tank/shark-graph.json).
// The Sharks speak as cartoon characters: nothing here is, or is written as, a statement by a real person.
// The Sharks stay blind here too: only the content a real Shark would be shown is read
// (never the model, the set or the analogy), plus the measured novelty.
// Pure: safe on the server, in the browser and in tests.
import { TANK_SHARKS } from "../../../../config/tank/sharks";
import { dimsText } from "../ideas";
import { CONTRARIAN_ID, lensLabel, type SharkReply } from "../panel";
import { baselineIdeas, LENS_IDS, type Idea, type LensId, type PanelCallout, type PanelRank, type PanelSplit, type SharkEvaluation, type TankSession } from "../types";

type Eval = SharkReply["evaluations"][number];
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t);
const lower = (t: string) => (t && !/^[A-Z]{2}/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
const NUM = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const num = (n: number) => NUM[n] ?? String(n);
const andList = (items: string[]) => (items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);
const an = (w: string) => `${/^[aeiou]/i.test(w) ? "an" : "a"} ${w}`;
function hash(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return h >>> 0;
}

// ---------- the baseline cluster in words ----------

const STOP = new Set(["with", "and", "the", "for", "kit", "set"]);
const tokens = (name: string) =>
  name
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.replace(/[^a-z-]/g, "").replace(/s$/, ""))
    .filter((t) => t.length >= 3 && !STOP.has(t));

/** The words the baseline ideas' names keep repeating, e.g. "smart air purifier": the product that already exists. */
export function clusterLabel(names: string[]): { label: string; search: string; words: string[] } {
  const count = new Map<string, { n: number; pos: number; first: number }>();
  names.forEach((name, k) => {
    const ts = tokens(name);
    [...new Set(ts)].forEach((t) => {
      const c = count.get(t) ?? { n: 0, pos: 0, first: k };
      c.n++;
      c.pos += ts.indexOf(t) / Math.max(1, ts.length - 1);
      count.set(t, c);
    });
  });
  const top = [...count].filter(([, c]) => c.n >= 2).sort((a, b) => b[1].n - a[1].n || a[1].first - b[1].first);
  const order = (list: typeof top) => list.sort((a, b) => a[1].pos / a[1].n - b[1].pos / b[1].n).map(([t]) => t);
  const words = order(top.slice(0, 3));
  if (!words.length) return { label: "standard product in this category", search: "the usual search", words: [] };
  return { label: words.join(" "), search: order(top.slice(0, 2)).join(" "), words };
}

// ---------- reading an idea ----------

type Found = [RegExp, string];
const SENSES: Found[] = [
  [/\bcameras?\b|computer vision|image sensor|\blens\b/, "camera"],
  [/microphone|\bmics?\b|\blistens?\b|\bhears?\b|sound sensor|acoustic/, "microphone"],
  [/radar|mmwave|millimet(re|er)[- ]wave/, "radar"],
  [/thermal|infrared|heat sensor/, "thermal sensor"],
  [/load cell|weight sensor|\bweighs?\b|\bscales?\b/, "weight sensor"],
  [/air[- ]quality|\bvoc\b|\bco2\b|particulate|humidity|gas sensor|temperature sensor/, "air sensor"],
  [/motion sensor|\bpir\b|presence|occupancy|accelerometer|vibration|proximity/, "motion sensor"],
  [/light sensor|ambient light|\blux\b/, "light sensor"],
];
const ACTS: Found[] = [
  [/\bmotor|servo|actuator/, "motor"],
  [/\bpump/, "pump"],
  [/\bfans?\b/, "fan"],
  [/\bvalve/, "valve"],
  [/robot(ic)? arm|\barm\b/, "arm"],
  [/\bwheels?\b|drives itself|rolls (itself|around)/, "wheels"],
  [/heating element|\bheater\b|compressor/, "heating element"],
  [/\bhinge|\bslid(e|es|ing)\b|\bflap\b|\bshutter\b/, "moving cover"],
];
const first = (re: RegExp, text: string): string | null => (text.match(re) ?? [null])[0];
const SHOWS = /display|screen|e-?ink|projector|projects|\bleds?\b|light ring|glows?|lights? up|\blamp\b|speaks|says|chimes?|\bturns\b|\bopens\b|\bcloses\b|\bpours\b|dispens/;
const CLAIM = /falls?\b(?= detection| alert|,| and| or|\.)|fall detection|illness|disease|diagnos\w*|medical|blood \w+|glucose|heart rate|apnoea|apnea|allergens?|mould|mold|gas leaks?|smoke|carbon monoxide|choking|intruders?|break-?ins?|spoil\w*|gone off|bacteria|germs?|sterilis\w*|steriliz\w*|sanitis\w*|sanitiz\w*/;
// The buyer an idea names, most specific first, in words a Shark can say back.
const WHO: Found[] = [
  [/new parents/, "new parents"],
  [/renters|tenants/, "renters"],
  [/students/, "students"],
  [/flatmates|roommates|housemates/, "people who share a flat"],
  [/home cooks?/, "home cooks"],
  [/light sleepers/, "light sleepers"],
  [/shift workers/, "shift workers"],
  [/remote workers|work(s|ing)? from home/, "people who work from home"],
  [/carers|caregivers/, "carers"],
  [/grandparents|older (adults|people|relatives|parents)|elderly/, "families looking after an older relative"],
  [/bab(y|ies)|toddlers?/, "parents of small children"],
  [/children|kids|teenagers/, "families with children"],
  [/\bpets?\b|\bdogs?\b|\bcats?\b/, "pet owners"],
  [/gardeners/, "gardeners"],
];
const NEGATED = /\b(no|not|without|never|nothing to|needs no|has no)\s+(\w+\s+){0,2}?(cameras?|microphones?|mics?|cloud|subscriptions?|apps?|batter(y|ies)|wi-?fi|internet|accounts?|screens?|drilling|wiring)\b/g;

export interface IdeaReading {
  name: string;
  what: string; // the pitch's own noun phrase: "a hallway light that learns when the household comes home"
  pitchWords: number; // how long the one-line pitch is
  part: string; // the part a Shark would pick on: the first sensor or moving part, else a material
  parts: number; // how many materials or components are listed
  senses: string[]; // what it senses with: "camera", "microphone", "radar" ...
  camera: boolean;
  mic: boolean;
  noCamera: boolean; // the pitch makes a point of having no camera or microphone
  acts: string[]; // what moves or heats: "motor", "pump", "fan" ...
  learns: string | null; // the verb the pitch uses for the intelligence: "learns", "recognises" ...
  claim: string | null; // a health or safety claim the device would have to prove: "fall detection", "mould"
  cloud: boolean;
  local: boolean; // says it works on the device, offline
  subscription: boolean;
  power: "battery" | "mains" | "solar" | null;
  install: string | null; // "drill", "wall-mount", "wiring" ...
  upkeep: string | null; // "refill", "filter", "recharge" ...
  shows: boolean; // what it does can be seen or heard in a short demonstration
  daily: boolean; // used every day
  who: string | null; // the buyer it names: "new parents", "renters" ...
  delight: boolean;
  cx: number; // how much there is to build, source and support
  bulky: boolean;
  dims: string;
  index: number; // novelty index 0-100 (measured, or estimated from content)
  measured: boolean;
  dist: number | null;
}

export function readIdea(idea: Idea, s: TankSession, cluster = clusterLabel(baselineIdeas(s).map((i) => i.name))): IdeaReading {
  const pitch = (idea.pitch ?? "").trim().replace(/[.!]+$/, "");
  const m = pitch.match(/^(.*?)\s+that\s+(.*)$/i);
  const thing = (m ? m[1] : pitch.split(/[:,;]| so | which /)[0]).trim();
  const clause = m ? m[2].split(/[,;:]| and | like /)[0].trim() : "";
  const what = lower(clause.split(" ").length >= 2 ? `${thing} that ${clause}` : thing) || lower(idea.name);

  const mats = (idea.materials ?? []).map((x) => x.toLowerCase().split(" or ")[0].trim()).filter(Boolean);
  const raw = `${idea.pitch ?? ""} ${idea.description ?? ""} ${idea.form ?? ""} ${mats.join(" ")}`.toLowerCase();
  const talk = raw.replace(NEGATED, " ");
  const senses = SENSES.filter(([re]) => re.test(talk)).map(([, w]) => w);
  const acts = ACTS.filter(([re]) => re.test(talk)).map(([, w]) => w);
  const camera = senses.includes("camera");
  const mic = senses.includes("microphone");
  const claim = first(CLAIM, talk);
  const cloud = /\bcloud\b|\bservers?\b|online account/.test(talk);
  const local = /on[- ]device|\blocally\b|\boffline\b|edge (ai|model)|never leaves|stays in the home|on the device/.test(raw);
  const d = idea.dimensions ?? { length_mm: 0, width_mm: 0, height_mm: 0 };
  const p = s.novelty?.points[idea.id];
  const overlap = tokens(`${thing} ${idea.name}`).filter((t) => cluster.words.includes(t)).length;
  const delight = /playful|delight|\bfun\b|friendly|charming|\bcalm|cosy|cozy|\bgift|proud|\bsmile|companion|bedtime|ritual/.test(talk);
  const estimate = clamp(50 - (overlap >= 2 ? 25 : 0) + Math.min(25, 8 * acts.length + 5 * Math.max(0, senses.length - 1)) + (delight ? 10 : 0), 5, 95);

  return {
    name: idea.name,
    what,
    pitchWords: pitch.split(/\s+/).filter(Boolean).length,
    part: senses[0] ?? acts[0] ?? mats[mats.length - 1] ?? "main part",
    parts: mats.length,
    senses,
    camera,
    mic,
    noCamera: /\b(no|without|not|never)\s+(\w+\s+){0,2}?(cameras?|microphones?|mics?)\b/.test(raw),
    acts,
    learns: first(/\blearns?\b|recogni[sz]es?|predicts?|understands?|adapts?|notices|works out|decides/, talk),
    claim,
    cloud,
    local,
    subscription: /subscription|per month|a month\b|monthly|membership/.test(talk),
    power: /batter(y|ies)|rechargeable|cordless/.test(talk) ? "battery" : /\bsolar\b/.test(talk) ? "solar" : /\bplugs?\b|mains|wall socket|outlet|usb-?c? power|power cable|plugged/.test(talk) ? "mains" : null,
    install: first(/drill\w*|screws?\b|wall[- ]mount\w*|ceiling[- ]mount\w*|hard-?wir\w*|rewir\w*|plumb\w*|electrician/, talk),
    upkeep: first(/refills?|cartridges?|filters?|recharg\w*|calibrat\w*|descal\w*/, talk),
    shows: SHOWS.test(talk) || acts.length > 0,
    daily: /every (morning|day|evening|night|meal)|each (morning|day|night|evening)|\bdaily\b|all day|always[- ]on|while you (sleep|cook)|overnight/.test(talk),
    who: WHO.find(([re]) => re.test(talk))?.[1] ?? null,
    delight,
    cx: senses.length + 2 * acts.length + (camera ? 1 : 0) + (cloud ? 1 : 0) + (claim ? 1 : 0) + (mats.length > 4 ? 1 : 0),
    bulky: Math.max(d.length_mm, d.width_mm, d.height_mm) >= 400 || (d.length_mm * d.width_mm * d.height_mm) / 1e6 >= 8,
    dims: dimsText({ dimensions: d }),
    index: p ? p.index : estimate,
    measured: !!p,
    dist: p ? p.dist : null,
  };
}

// ---------- shared scoring ----------

/** The Contrarian's penalty: nothing above an index of about 70, then one point for every 5.5 the index falls (9 for a typical baseline idea at 20). */
export const demoPenalty = (index: number) => clamp(Math.round((70 - index) / 5.5), 0, 10);

/** A home lens is decisive: a score just above or below the middle is pushed off it, so only a true 6 stays in the middle. */
const decisive = (v: number) => clamp(v >= 7 ? v + 1 : v <= 5 ? v - 1 : v, 1, 10);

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

interface Ctx {
  r: IdeaReading;
  label: string; // "smart air purifier": what the baseline ideas keep being
  generic: boolean; // index 30 or below: inside the baseline cluster
  pick: (slot: string, patterns: string[]) => string;
}
const sensesText = (r: IdeaReading) => (r.senses.length ? andList(r.senses.map(an)) : "no sensor I can name");
const actsText = (r: IdeaReading) => andList(r.acts.map(an));
const partsText = (r: IdeaReading) => `${num(r.parts)} listed part${r.parts === 1 ? "" : "s"}`;
const listens = (r: IdeaReading) => (r.camera && r.mic ? "a camera and a microphone" : r.camera ? "a camera" : "a microphone");

// ---------- Parks: e-commerce and retail. Home lens: desirability ----------
// Style in the graph: explained in one or two sentences, solves a real problem, shown working, wanted by every household.

function parks(c: Ctx): Omit<Eval, "option"> {
  const { r, label, generic, pick } = c;
  const wordy = r.pitchWords > 22 && !r.shows;
  const desirability = generic ? 3 : wordy ? 4 : decisive(6 + (r.shows && r.pitchWords <= 22 ? 1 : 0) + (r.daily ? 1 : 0) - (r.upkeep ? 1 : 0) - (r.install ? 1 : 0));
  const viability = generic ? 4 : clamp(7 + (r.cx <= 2 ? 1 : 0) - (r.install ? 2 : 0) - (r.subscription ? 1 : 0) - (r.bulky ? 1 : 0), 1, 10);
  const feasibility = clamp(8 - Math.round(r.cx / 2) - (r.claim ? 1 : 0), 1, 10);
  const stance = desirability >= 7 && viability >= 5 ? "in" : "out";
  return {
    desirability,
    desirability_why: generic
      ? pick("d", [`On a product page ${r.name} is one more ${label}, and a shopper scrolls straight past it.`, `Put ${r.name} beside the ${label} already on sale and nobody can say which is which.`])
      : wordy
        ? `It takes ${r.pitchWords} words to say what ${r.name} is, and a shopper gives it one sentence.`
        : r.shows && r.pitchWords <= 22
          ? pick("d", [`A shopper can watch ${r.what} in a ten-second clip and understand it without the sound on.`, `${r.name} can be shown doing its job on a kitchen counter in seconds, and that is what sells a home gadget.`])
          : r.install
            ? `People would want ${r.what}, until they read that it needs ${an(r.install)}.`
            : `${r.name} solves the problem, but nothing about it can be seen working in a short demonstration.`,
    viability,
    viability_why: generic
      ? `Every store already lists a ${label}, so the only thing left to compete on is price.`
      : r.install
        ? `Anything that needs ${an(r.install)} gets sent back by the buyers who do not own one.`
        : r.subscription
          ? `A box price plus a subscription is a harder sale on a store shelf than a box price alone.`
          : r.bulky
            ? `At ${r.dims} it takes a lot of shelf and a large parcel for one sale.`
            : pick("v", [`${cap(partsText(r))} in a box a store can stack, at a price a household does not have to discuss.`, `It ships in one small box and explains itself on the front of it.`]),
    feasibility,
    feasibility_why: r.claim
      ? `It promises to deal with ${r.claim}, and a store will ask for proof before it goes on the shelf.`
      : r.cx <= 2
        ? `${cap(partsText(r))} and ${sensesText(r)}: this can be in a box within a season.`
        : r.acts.length
          ? `${cap(actsText(r))} inside a home product means returns when it sticks, so it needs testing before it ships.`
          : `${cap(sensesText(r))} have to work in every kind of home, not just the demonstration one.`,
    generic_penalty: 0,
    stance,
    verdict:
      stance === "in"
        ? pick("verdict", [
            `I can say what ${r.name} is in one sentence and show it working in ten seconds. That is a product I can sell, so I am in.`,
            `${r.name} solves a problem people have at home${r.daily ? " every day" : ""}, and they can see it do it. I am in.`,
            `Shoppers will understand ${r.name} from the front of the box, which is most of the work done. I am in.`,
          ])
        : generic
          ? `${r.name} is a ${label}, and the shelf is full of those. Nobody would want to give it back, because nobody would notice they had it, so I am out.`
          : wordy
            ? `I needed the whole description to understand ${r.name}, and a shopper will not read it. Until it fits in one sentence, I am out.`
            : r.install
              ? `I like what ${r.name} does and I do not like asking a shopper for ${an(r.install)}. Make it something they can simply put down and switch on, and ask me again; for now I am out.`
              : `${r.name} is a nice thing to have, and nice-to-have products come back to the store. I am out until I can see the problem it takes away.`,
    question: generic
      ? `Stores already sell this. What would make a shopper choose yours?`
      : wordy
        ? `Say what ${r.name} is in one sentence. What is the sentence?`
        : r.install
          ? `How many of your buyers can do the ${r.install} themselves?`
          : pick("q", [`Have you shown ${r.name} to twenty strangers, and how many asked where to buy it?`, `What does the ten-second demonstration of ${r.name} look like?`]),
  };
}

// ---------- Bucks: money. Home lens: viability ----------
// Style in the graph: the money comes back out of sales, reachable targets, no price ahead of the sales.

function bucks(c: Ctx): Omit<Eval, "option"> {
  const { r, label, generic, pick } = c;
  const freeCloud = r.cloud && !r.subscription;
  const repeat = r.subscription || !!r.upkeep;
  const heavy = r.cx >= 6;
  const viability = generic ? 3 : decisive(6 + (repeat ? 2 : 0) - (freeCloud ? 2 : 0) - (heavy ? 3 : r.cx >= 4 ? 1 : 0) + (r.cx <= 2 ? 1 : 0) - (r.install ? 1 : 0) - (r.bulky ? 1 : 0));
  const feasibility = clamp(9 - Math.round(r.cx * 0.75), 1, 10);
  const desirability = clamp(6 + (r.daily ? 1 : 0) - (generic ? 1 : 0) - (r.subscription ? 1 : 0), 1, 10);
  const stance = viability >= 7 && feasibility >= 4 ? "in" : "out";
  return {
    desirability,
    desirability_why: generic
      ? `A ${label} sells every week, at the lowest price on the page.`
      : r.subscription
        ? `People want ${r.what}; fewer of them want another monthly charge.`
        : r.daily
          ? `Something used every day earns its price faster than something used once a month.`
          : `People would pay for ${r.what}, but I want the price tested before the parts are ordered.`,
    viability,
    viability_why: generic
      ? `No margin: ${r.name} joins a price war with nothing to fight with.`
      : freeCloud
        ? `It leans on the cloud with no subscription, so every unit sold is a bill that keeps coming with no income against it.`
        : heavy
          ? `I count ${sensesText(r)}${r.acts.length ? `, plus ${actsText(r)}` : ""}: the parts alone eat the margin before support and returns.`
          : r.subscription
            ? `A subscription means the money keeps coming back after the box is sold, which is the only kind of hardware margin I trust.`
            : r.upkeep
              ? `Every ${r.upkeep.replace(/s$/, "")} is a repeat sale, so one customer pays more than once.`
              : r.cx <= 2
                ? `${cap(partsText(r))} and ${sensesText(r)}: a low cost per unit, and the money is back from the first batch.`
                : `The cost sheet works if the ${r.part} can be bought at a small-batch price.`,
    feasibility,
    feasibility_why:
      r.cx <= 2
        ? `Few parts, nothing exotic: I could get a factory quote this week.`
        : r.acts.length
          ? `${cap(actsText(r))} and ${sensesText(r)}: each one is a supplier, a test and a way to fail.`
          : `${cap(sensesText(r))} on one board is buildable; the cost is in making it reliable.`,
    generic_penalty: 0,
    stance,
    verdict:
      stance === "in"
        ? pick("verdict", [
            `${r.name} has a way to pay me back: ${r.subscription ? "a subscription on top of the box" : r.upkeep ? `a ${r.upkeep.replace(/s$/, "")} the customer buys again` : "a low cost per unit and a price with room in it"}. I am in, on a small first batch.`,
            `I can see when the money comes back on ${r.name}, which is more than I can say for most hardware. I am in.`,
          ])
        : generic
          ? `${r.name} is a ${label} with no margin and no reason for one. Money put into it does not come back, so I am out.`
          : freeCloud
            ? `${r.name} runs up a cloud bill for every customer and charges them nothing for it. Fix that and call me; until then I am out.`
            : heavy
              ? `Count the parts in ${r.name} with me: ${sensesText(r)}${r.acts.length ? `, ${actsText(r)}` : ""}. At a home price there is nothing left for me, so I am out.`
              : `Show me what one ${r.name} costs to make, ship and support. Today it is a story without a number, and I am out.`,
    question: generic
      ? `What stops a competitor selling the same ${label} for a dollar less next month?`
      : freeCloud
        ? `Who pays for the cloud in year three, when the customer paid once?`
        : heavy
          ? `Which part can you take out of ${r.name} without losing the reason to buy it?`
          : pick("q", [`What does one ${r.name} cost to land, and how many do you have to sell before the money is back?`, `What sales target for ${r.name} are you certain you can hit in the first six months?`]),
  };
}

// ---------- Sparks: marketing, brand and people. Home lens: desirability (brand pull) ----------
// Style in the graph: a named buyer, a story they would repeat, trust, and claims that can be proved.

function sparks(c: Ctx): Omit<Eval, "option"> {
  const { r, label, generic, pick } = c;
  const watched = (r.camera || r.mic) && !r.local;
  const fresh = r.index >= 60;
  const desirability = generic ? 3 : decisive(5 + (r.who ? 2 : 0) + (r.delight ? 1 : 0) + (fresh ? 1 : 0) + (r.noCamera ? 1 : 0) - (watched ? 2 : 0) - (r.claim ? 1 : 0));
  const viability = clamp(6 + (r.who ? 1 : 0) + (r.delight ? 1 : 0) - (generic ? 2 : 0) - (watched ? 1 : 0), 1, 10);
  const feasibility = clamp(7 - (r.claim ? 2 : 0) - (r.acts.length >= 2 ? 1 : 0), 1, 10);
  const stance = desirability >= 7 && !(r.claim && watched) ? "in" : "out";
  return {
    desirability,
    desirability_why: generic
      ? `Nobody has ever told a friend about their ${label}; there is no story in ${r.name} to repeat.`
      : watched
        ? `${cap(listens(r))} in the home that sends what it picks up somewhere else is a trust problem before it is a product.`
        : r.who
          ? pick("d", [`I know exactly who ${r.name} is for: ${r.who}. A brand starts with one buyer you can picture.`, `${cap(r.who)} will recognise themselves in ${r.name}, and that is where a brand begins.`])
          : r.noCamera
            ? `No camera and no microphone is a line people will repeat, and it makes ${r.name} easy to trust.`
            : r.delight
              ? `There is some warmth in ${r.name}, but I cannot yet picture the one person it is for.`
              : `${r.name} works, but I cannot tell who it is for or what they would say about it.`,
    viability,
    viability_why: generic
      ? `With no story, ${r.name} can only be sold on price.`
      : watched
        ? `Winning back trust costs more in advertising than the ${r.part} costs to buy.`
        : r.who && r.delight
          ? `${cap(r.who)} talk to each other, and a product they like gets passed on without paying for the introduction.`
          : r.who
            ? `A clear buyer, ${r.who}, makes every advertising dollar go further.`
            : `Without a named buyer, the marketing has to reach everyone, and that is expensive.`,
    feasibility,
    feasibility_why: r.claim
      ? `It says it handles ${r.claim}. Before I believe the brand I want to see that claim proved, on paper.`
      : r.acts.length >= 2
        ? `${cap(actsText(r))} have to keep working in a real home, or the reviews write the brand for you.`
        : `Nothing here that a careful team could not build; the question is who is building it.`,
    generic_penalty: 0,
    stance,
    verdict:
      stance === "in"
        ? pick("verdict", [
            `${r.name} has a buyer I can picture${r.who ? `, ${r.who},` : ""} and a line they would say to a friend. Give me people who will own their mistakes and I am in.`,
            `I can hear how someone describes ${r.name} to a neighbour, and that is the brand. I am in.`,
            `There is a story in ${r.name} that sells it without a discount. I am in, and I want to meet whoever is running it.`,
          ])
        : generic
          ? `There is no brand in another ${label}. ${r.name} gives a buyer nothing to care about, so I am out.`
          : watched
            ? `I would not put ${listens(r)} that reports to the cloud in my own home, and I will not ask a customer to. ${r.name} needs to earn that trust first, so I am out.`
            : r.claim
              ? `${r.name} makes a promise about ${r.claim}. Prove it to me with numbers I can check and I will listen; today I am out.`
              : `I like ${r.name} and I cannot tell you who it is for. Come back with one buyer and one sentence they would say, and until then I am out.`,
    question: generic
      ? `Why would anyone tell a friend about ${r.name}?`
      : watched
        ? `What exactly leaves the house, and can you prove it?`
        : r.claim
          ? `What evidence do you have that ${r.name} gets ${r.claim} right, and who checked it?`
          : pick("q", [`Who is the one person ${r.name} is for, and what would they say about it to a friend?`, `When something goes wrong with ${r.name} in a customer's home, whose job is it to put it right?`]),
  };
}

// ---------- Snarks, the Contrarian. Home lens: feasibility, plus the generic penalty ----------
// Style in the graph: does the device do what it claims, does it need a fortune to grow, and is it one more of the same.

function snarks(c: Ctx): Omit<Eval, "option"> {
  const { r, label, generic, pick } = c;
  const penalty = demoPenalty(r.index);
  const mid = !generic && r.index < 60;
  const hardAi = (r.camera || r.mic) && r.local;
  const hungry = r.cloud && r.camera;
  const drain = r.power === "battery" && r.senses.length >= 2;
  const feasibility = generic ? 9 : decisive(8 - (r.claim ? 3 : 0) - (hardAi ? 2 : 0) - Math.min(2, r.acts.length) - (drain ? 1 : 0) - (r.senses.length >= 3 ? 1 : 0));
  const desirability = generic ? 3 : mid ? 5 : r.index < 85 ? 6 : 7;
  const viability = generic ? 2 : hungry ? 3 : mid ? 5 : 7;
  const stance = penalty <= 1 && feasibility >= 6 && !hungry ? "in" : "out";
  const resembles = generic ? `Resembles the ${label} every store already lists.` : penalty >= 3 ? `Resembles a ${label} with one new trick, the ${r.part}.` : penalty > 0 ? `Resembles a ${label} from a distance.` : `Nothing I can name comes close.`;
  return {
    desirability,
    desirability_why: generic ? `People want the problem solved; they do not want another ${label}.` : mid ? `Some would want ${r.name}, and most would not notice it is different.` : `People would stop and look at ${r.what}, which almost never happens.`,
    viability,
    viability_why: generic
      ? `${r.name} joins a price war late, with nothing to fight with.`
      : hungry
        ? `A camera in every home and a cloud behind it is a business that needs a fortune to grow, and I stay away from those.`
        : mid
          ? `A ${label} with a twist is copied within a month.`
          : `Nobody can undercut a product they have not thought of, which buys ${r.name} a year, maybe two.`,
    feasibility,
    feasibility_why: generic
      ? `Of course it can be built. Everyone already builds it.`
      : r.claim
        ? `It claims to catch ${r.claim} with ${sensesText(r)}. If the reading is wrong once, the product is finished.`
        : hardAi
          ? `Doing the recognition on the device, from ${listens(r)}, on a home-gadget chip is the hard part, and the pitch treats it as solved.`
          : r.acts.length
            ? `${cap(actsText(r))} that the device controls by itself: it has to work on the thousandth day, not in the demonstration.`
            : drain
              ? `${cap(sensesText(r))} running on a battery: tell me how long it lasts before it becomes a thing to recharge.`
              : `${cap(sensesText(r))} doing a job such parts already do well: unusual, not difficult.`,
    generic_penalty: penalty,
    stance,
    verdict:
      penalty >= 8
        ? pick("verdict", [`${resembles} ${r.name} is that product again, so I am taking ${penalty} points off and I am out.`, `${resembles} ${r.name} is what you get when you ask for the average. ${penalty} points off, and I am out.`])
        : penalty >= 3
          ? `${resembles} The trick is not enough, so I am taking ${penalty} points off ${r.name} and I am out.`
          : r.claim
            ? `${resembles} But ${r.name} lives or dies on getting ${r.claim} right, and the record I am modelled on includes a sensing gadget whose readings could not be trusted. Show me the accuracy first; I am out.`
            : hungry
              ? `${resembles} New is not the problem with ${r.name}; the money it would need to grow is. I am out.`
              : stance === "in"
                ? pick("verdict", [`${resembles} I went looking for the reason to say no to ${r.name} and did not find one, so I am in.`, `${resembles} ${r.name} does something I have not seen, with parts that can do it. I am in, and I will not say that twice.`])
                : `${resembles} ${r.name} is new, and I do not believe the ${r.part} does what the pitch says yet. I am out until I see it work.`,
    question:
      penalty >= 8
        ? `There are plenty of these. Why make one more?`
        : penalty >= 3
          ? `Take away the ${r.part}. What is left that I cannot already buy?`
          : r.claim
            ? `How often does ${r.name} get ${r.claim} wrong, and how do you know?`
            : hardAi
              ? `Which chip runs the model in ${r.name}, and what have you actually seen it recognise?`
              : pick("q", [`How long before the ${label} makers copy ${r.name}, and what do you have ready when they do?`, `What does ${r.name} do on the day the ${r.part} gives a wrong answer?`]),
  };
}

const JUDGES: Record<string, (c: Ctx) => Omit<Eval, "option">> = { parks, bucks, sparks, snarks };

/** One Shark's scripted reply for the options, in the shape the model is asked for. */
export function demoSharkReply(s: TankSession, sharkId: string, options: Idea[]): SharkReply {
  const cluster = clusterLabel(baselineIdeas(s).map((i) => i.name));
  const picker = new Picker(sharkId);
  const judge = JUDGES[sharkId] ?? parks;
  return {
    evaluations: options.map((idea, k) => {
      const r = readIdea(idea, s, cluster);
      // An idea that carries the cluster's own name would otherwise be told it "is a <its own name>".
      const label = r.name.toLowerCase() === cluster.label ? "standard product in its category" : cluster.label;
      const e = judge({ r, label, generic: r.index <= 30, pick: (slot, patterns) => picker.pick(slot, r.name, patterns) });
      return { option: k + 1, ...e, generic_penalty: sharkId === CONTRARIAN_ID ? e.generic_penalty : 0 };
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
      : `It leads on ${lensLabel(best).toLowerCase()} (${top.lens[best].toFixed(1)}) and ${lensLabel(second).toLowerCase()} (${top.lens[second].toFixed(1)}), and ${top.ins === sharks ? `all ${num(sharks)} Sharks are in` : `${num(top.ins)} of the ${num(sharks)} Sharks ${top.ins === 1 ? "is" : "are"} in`}${top.penalty ? `, even after the Contrarian took ${top.penalty} point${top.penalty === 1 ? "" : "s"} off for sitting close to the baseline` : ", with nothing taken off by the Contrarian"}.`;
  const doubt = doubter
    ? split
      ? ` The open argument is ${lensLabel(split.lens).toLowerCase()}: ${sharkName(split.low.shark_id)} gives it ${split.low.score} and ${sharkName(split.high.shark_id)} gives it ${split.high.score}.`
      : ` Its weakest lens is ${lensLabel(weakest).toLowerCase()} (${top.lens[weakest].toFixed(1)}), where ${sharkName(doubter.shark_id)} gives it ${doubter.scores[weakest]}.`
    : "";
  const test = ` Test that first: ${TEST_FIRST[split?.lens ?? weakest](name)}.`;
  const close = !runner ? " It was the only idea judged, so treat the score as a first reading, not a comparison." : runner.idea_id !== controlId && top.total - runner.total <= 2 ? (top.total - runner.total < 0.05 ? ` ${nameOf(runner.idea_id)} has the same total and is worth keeping alive.` : ` ${nameOf(runner.idea_id)} is only ${(top.total - runner.total).toFixed(1)} points behind and is worth keeping alive.`) : "";
  return { rationale: `${lead}${doubt}${test}${close}` };
}
