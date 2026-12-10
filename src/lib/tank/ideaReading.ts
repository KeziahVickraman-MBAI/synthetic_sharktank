// Stage 6: reading an idea as a piece of AI hardware for the home. Plain text matching over what a
// Shark is shown (the pitch, description, form and parts), plus the measured novelty index and the
// brief's shelf price. Two users:
// - the sample Sharks (demo/panel.ts) score and write their verdicts from these readings;
// - the live panel (panelServer.ts) uses them to pick the cases from each Shark's case book most
//   like the ideas being judged.
// The rules in config/tank/shark-cases.json name a `feature`; RULE_FEATURES below says what each
// one means and how it is read. Pure: safe on the server, in the browser and in tests.
import { dimsText } from "./ideas";
import { baselineIdeas, type Idea, type TankSession } from "./types";

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lower = (t: string) => (t && !/^[A-Z]{2}/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);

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

// ---------- the shelf price and a rough parts cost ----------

export interface ShelfPrice {
  currency: string; // as the brief writes it: "SGD", "$" ...
  low: number;
  high: number;
}

/** The retail price the brief gives ("Retail price SGD 59 to 89"), or null when it gives none. */
export function shelfPrice(budget: string | undefined | null): ShelfPrice | null {
  const m = (budget ?? "").match(/retail[^0-9$£€]*?(SGD|USD|S\$|US\$|EUR|GBP|\$|£|€)?\s*(\d[\d,]*)(?:\s*(?:to|-|–)\s*(?:SGD|USD|S\$|US\$|EUR|GBP|\$|£|€)?\s*(\d[\d,]*))?/i);
  if (!m) return null;
  const low = Number(m[2].replace(/,/g, ""));
  const high = m[3] ? Number(m[3].replace(/,/g, "")) : low;
  return Number.isFinite(low) && low > 0 ? { currency: m[1] ?? "", low, high: Math.max(low, high) } : null;
}

/**
 * A deliberately rough cost per unit for the listed parts at first-batch quantities, in the brief's
 * currency. It is the sample panel's own estimate for comparing ideas with each other, not a quote,
 * and is always shown as "a rough count".
 */
const PART_COST: [RegExp, number][] = [
  [/camera|image sensor/, 12],
  [/display|screen|e-?ink/, 11],
  [/radar|mmwave/, 9],
  [/receiver|hub|base station/, 9],
  [/long-range|lora|sub-?ghz|radio/, 7],
  [/load cell|weight sensor/, 6],
  [/thermal|infrared array/, 9],
  [/air[- ]quality|\bvoc\b|co2|particulate/, 8],
  [/accelerometer|vibration|imu/, 3],
  [/microphone|\bmics?\b/, 2],
  [/\bpir\b|passive infrared|motion sensor/, 3],
  [/wi-?fi|bluetooth|wireless board/, 4],
  [/circuit board|\bpcb\b|controller|chip/, 5],
  [/motor|servo|actuator|solenoid|striker/, 4],
  [/\bfans?\b|\bpump/, 4],
  [/heating (film|element)|heater/, 4],
  [/batter(y|ies)|coin cell|rechargeable/, 3],
  [/\bleds?\b|light ring|lamp/, 3],
  [/speaker/, 3],
  [/filter/, 3],
  [/housing|shell|case|clip|post|base|bracket|frame|plastic|nylon|polypropylene|\babs\b|steel|aluminium|aluminum|wood/, 2],
  [/silicone|fabric|mat|pad|grille|foam/, 1],
];
export function partsCost(materials: string[]): number {
  return materials.reduce((total, m) => {
    const text = m.toLowerCase();
    // A part named as several things ("Load cell and circuit board") is costed as each of them.
    const hits = PART_COST.filter(([re]) => re.test(text)).map(([, c]) => c);
    const pairs = text.includes(" and ") || text.includes(" with ") ? hits : hits.slice(0, 1);
    const count = /\b(two|pair)\b/.test(text) ? 2 : /\bthree\b/.test(text) ? 3 : 1;
    return total + count * (pairs.length ? pairs.reduce((a, b) => a + b, 0) : 2);
  }, 0);
}

// ---------- reading an idea ----------

type Found = [RegExp, string];
const SENSES: Found[] = [
  [/\bcameras?\b|computer vision|image sensor|\blens\b/, "camera"],
  [/microphone|\bmics?\b|sound sensor|acoustic/, "microphone"],
  [/radar|mmwave|millimet(re|er)[- ]wave/, "radar"],
  [/thermal|infrared|heat sensor/, "thermal sensor"],
  [/load cell|weight sensor|\bweighs?\b|\bweighing\b|\bscales?\b/, "weight sensor"],
  [/air[- ]quality|\bvoc\b|\bco2\b|particulate|humidity|gas sensor|temperature sensor/, "air sensor"],
  [/motion sensor|\bpir\b|presence|occupancy|accelerometer|vibration|proximity/, "motion sensor"],
  [/light sensor|ambient light|\blux\b/, "light sensor"],
];
const ACTS: Found[] = [
  [/\bmotor|servo|actuator/, "motor"],
  [/solenoid|striker/, "striker"],
  [/\bpump/, "pump"],
  [/\bfans?\b/, "fan"],
  [/\bvalve/, "valve"],
  [/robot(ic)? arm|\barm\b/, "arm"],
  [/\bwheels?\b|drives itself|rolls (itself|around)/, "wheels"],
  [/heating element|heating film|\bheater\b|compressor|\bwarms?\b/, "heating element"],
  [/\bhinge|\bslid(e|es|ing)\b|\bflap\b|\bshutter\b/, "moving cover"],
];
const first = (re: RegExp, text: string): string | null => (text.match(re) ?? [null])[0];
const SHOWS = /display|screen|e-?ink|projector|projects|\bleds?\b|light ring|glows?|lights? up|\blamp\b|speaks|says|chimes?|\bknocks?\b|\bpings?\b|\bturns\b|\bopens\b|\bcloses\b|\bpours\b|dispens|\brais(es|ed)\b|\bwarms?\b/;
const CLAIM = /falls?\b(?= detection| alert|,| and| or|\.)|detects? a fall|fall detection|illness|disease|diagnos\w*|medical|blood \w+|glucose|heart rate|apnoea|apnea|allergens?|mould|mold|gas leaks?|smoke|carbon monoxide|choking|intruders?|break-?ins?|spoil\w*|gone off|bacteria|germs?|sterilis\w*|steriliz\w*|sanitis\w*|sanitiz\w*|calories/;
// The buyer an idea names, most specific first, in words a Shark can say back.
const WHO: Found[] = [
  [/new parents/, "new parents"],
  [/domestic helper|\bthe helper\b/, "families with a domestic helper"],
  [/grandchild(ren)?/, "families where grandparents and grandchildren share a table"],
  [/working parents|busy parents/, "busy working parents"],
  [/renters|tenants/, "renters"],
  [/students/, "students"],
  [/flatmates|roommates|housemates/, "people who share a flat"],
  [/home cooks?/, "home cooks"],
  [/light sleepers/, "light sleepers"],
  [/shift workers/, "shift workers"],
  [/remote workers|work(s|ing)? from home/, "people who work from home"],
  [/carers|caregivers/, "carers"],
  [/adult child|grown-up child|parent's (tea|kettle|home|pipe)|elderly parent|ageing parent|aging parent|grandparents|older (adults|people|relatives|parents)|elderly|seniors/, "adult children looking out for an older parent"],
  [/bab(y|ies)|toddlers?/, "parents of small children"],
  [/\bchild(ren)?\b|\bchild's\b|kids|teenagers/, "families with children"],
  [/\bpets?\b|\bdogs?\b|\bcats?\b/, "pet owners"],
  [/gardeners/, "gardeners"],
  [/\bfamil(y|ies)\b|household/, "busy families"],
];
// "no camera, microphone or wearable": the negation covers the whole list.
const NEGATABLE = "cameras?|microphones?|mics?|wearables?|cloud|subscriptions?|apps?|batter(?:y|ies)|wi-?fi|internet|accounts?|screens?|drilling|wiring|routers?|passwords?";
const NEGATED = new RegExp(`\\b(?:no|not|without|never|nothing to|needs no|has no)\\s+(?:[\\w-]+\\s+){0,2}?(?:${NEGATABLE})(?:,?\\s+(?:or|and|nor)?\\s*(?:${NEGATABLE}))*\\b`, "g");
const PROBLEM = /forget|forgot|waste|spoil|\bmiss(ed|es|ing)?\b|worr|\blost\b|\blate\b|spill|mess|leak|\balone\b|quiet day|too quiet|unusual|not normal|no answer|unanswered|\bfire\b|\bfalls?\b|outage/;
// An everyday thing the idea attaches to, which an existing maker could build the trick into.
const HOST = /kettle|fridge|stove|rice cooker|cooker|lock|bulb|vent|thermostat|toilet|shower head|pillow|mattress|toothbrush|key bowl|lazy susan|bookmark|school-bag hook|picture book|desk lamp/;

export interface IdeaReading {
  name: string;
  what: string; // the pitch's own noun phrase: "a hallway light that learns when the household comes home"
  pitchWords: number; // how long the one-line pitch is
  part: string; // the part a Shark would pick on: the first sensor or moving part, else a material
  parts: number; // how many materials or components are listed
  partsCost: number; // a rough cost of the listed parts, in the brief's currency (see PART_COST)
  price: ShelfPrice | null; // the brief's retail price
  senses: string[]; // what it senses with: "camera", "microphone", "radar" ...
  camera: boolean;
  mic: boolean;
  noCamera: boolean; // the pitch makes a point of having no camera or microphone
  acts: string[]; // what moves or heats: "motor", "pump", "fan" ...
  learns: string | null; // the verb the pitch uses for the intelligence: "learns", "recognises" ...
  claim: string | null; // a health or safety claim the device would have to prove: "fall detection", "mould"
  cloud: boolean;
  local: boolean; // says it works on the device, offline
  app: boolean; // needs a phone or an app to be useful
  offline: boolean; // makes a point of working with no home network
  subscription: boolean;
  patent: boolean;
  power: "battery" | "mains" | "solar" | null;
  install: string | null; // "drill", "wall-mount", "wiring" ...
  upkeep: string | null; // "refill", "filter", "recharge" ...
  shows: boolean; // what it does can be seen or heard in a short demonstration
  daily: boolean; // used every day
  problem: boolean; // names a problem it takes away
  messages: boolean; // its job is to send word to someone else (a line, a ping, an alert)
  judges: boolean; // a model decides on its own whether a day or a reading is normal
  host: string | null; // the everyday thing it attaches to: "kettle", "pipe" ...
  who: string | null; // the buyer it names: "new parents", "renters" ...
  delight: boolean;
  cx: number; // how much there is to build, source and support
  bulky: boolean;
  dims: string;
  index: number; // novelty index 0-100 (measured, or estimated from content)
  measured: boolean;
  dist: number | null;
}

export function readIdea(idea: Idea, s: Pick<TankSession, "ideas" | "novelty" | "brief">, cluster = clusterLabel(baselineIdeas(s as TankSession).map((i) => i.name))): IdeaReading {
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
  const local = /on[- ]device|on the device|\blocally\b|\boffline\b|edge (ai|model)|never leaves|stays in the home/.test(raw);
  const d = idea.dimensions ?? { length_mm: 0, width_mm: 0, height_mm: 0 };
  const p = s.novelty?.points[idea.id];
  const overlap = tokens(`${thing} ${idea.name}`).filter((t) => cluster.words.includes(t)).length;
  const delight = /playful|delight|\bfun\b|friendly|charming|\bcalm|cosy|cozy|\bgift|proud|\bsmile|companion|bedtime|ritual|\bwarm(th|s)?\b/.test(talk);
  const estimate = clamp(50 - (overlap >= 2 ? 25 : 0) + Math.min(25, 8 * acts.length + 5 * Math.max(0, senses.length - 1)) + (delight ? 10 : 0), 5, 95);

  return {
    name: idea.name,
    what,
    pitchWords: pitch.split(/\s+/).filter(Boolean).length,
    part: senses[0] ?? acts[0] ?? mats[mats.length - 1] ?? "main part",
    parts: mats.length,
    partsCost: partsCost(idea.materials ?? []),
    price: shelfPrice(s.brief?.budget),
    senses,
    camera,
    mic,
    noCamera: /\b(no|without|not|never)\s+(\w+\s+){0,2}?(cameras?|microphones?|mics?)\b|\bno camera\b/.test(raw),
    acts,
    learns: first(/\blearns?\b|\blearnt\b|recogni[sz]es?|predicts?|understands?|adapts?|notices|works out|decides|scores (each|the) day|\bmodel\b/, talk),
    claim,
    cloud,
    local,
    app: /\bapp\b|phone|smartphone|notification/.test(talk),
    offline: /no wi-?fi|without (the )?(wi-?fi|internet|network)|network (has been |is )?down|needs no (wi-?fi|router|account)|no router|no account|offline|long-range|outage/.test(raw),
    subscription: /subscription|per month|a month\b|monthly|membership/.test(talk),
    patent: /patent/.test(talk),
    power: /batter(y|ies)|rechargeable|cordless|coin cell/.test(talk) ? "battery" : /\bsolar\b/.test(talk) ? "solar" : /\bplugs?\b|mains|wall socket|outlet|usb-?c? power|power cable|plugged|cable notch/.test(talk) ? "mains" : null,
    install: first(/drill\w*|screws?\b|wall[- ]mount\w*|ceiling[- ]mount\w*|hard-?wir\w*|rewir\w*|plumb\w*|electrician/, talk),
    upkeep: first(/refill (?:packs?|pods?|bottles?|cartridges?|rolls?)|cartridges?|\bfilters?\b|replacement (?:filters?|pads?|heads?|bags?)|paper rolls?|(?:new|extra|expansion) (?:pegs|packs|cards|tokens)|sell as (?:small )?packs|recharg\w*|calibrat\w*|descal\w*|coin cell/, talk),
    shows: SHOWS.test(talk) || acts.length > 0,
    daily: /every (morning|day|evening|night|meal|cup)|each (morning|day|night|evening)|\bdaily\b|all day|always[- ]on|while you (sleep|cook)|overnight|first cup|of the day/.test(talk),
    problem: PROBLEM.test(talk),
    messages: /sends? (one|a|a single)? ?(short )?(line|message|ping|alert|note)|alerts? the family|notif(y|ies) the family|tells? the family|family gets an alert|evening line|sends nothing/.test(talk),
    judges: /scores? (each|the) day|scores the day|unusual(ly)? quiet|too quiet|not normal|a quiet day|what kind of day|decides? (whether|if)|works out (whether|if|what)/.test(talk),
    host: first(HOST, talk),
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

// ---------- the features the judging rules name ----------

/** Something the customer buys again: a refill, a filter, paper, or add-on packs. */
const rebought = (r: IdeaReading) => !!r.upkeep && /refill|cartridge|filter|replacement|paper|pegs|packs|cards|tokens/.test(r.upkeep);

/** What each rule feature means, and how it is read from an idea. Shown in docs/sharks.md and the record panel. */
export const RULE_FEATURES = {
  one_sentence_demo: { label: "Shown working in one sentence", test: (r: IdeaReading) => r.shows && r.pitchWords <= 22 },
  needs_explaining: { label: "Takes a paragraph to explain", test: (r: IdeaReading) => r.pitchWords > 22 && !r.shows },
  everyday_problem: { label: "An everyday problem", test: (r: IdeaReading) => r.daily && r.problem },
  nice_to_have: { label: "Nice to have, no sharp problem", test: (r: IdeaReading) => !r.daily && !r.problem && !r.claim },
  replaces_conversation: { label: "Stands in for a conversation", test: (r: IdeaReading) => r.messages && !r.offline },
  pricey: { label: "Priced beyond an impulse buy", test: (r: IdeaReading) => (r.price ? r.price.high > 150 || r.partsCost * 3 > r.price.high : r.cx >= 6 || r.bulky) },
  installation: { label: "Needs installing", test: (r: IdeaReading) => !!r.install },
  retail_ready: { label: "Ready for a shelf and a demonstration", test: (r: IdeaReading) => r.shows && !r.install && !r.bulky && r.parts <= 4 && r.cx <= 3 },
  consumable: { label: "A refill bought again", test: (r: IdeaReading) => rebought(r) },
  repeat_revenue: { label: "The customer pays again", test: (r: IdeaReading) => r.subscription || rebought(r) },
  one_time_purchase: { label: "One sale, nothing bought again", test: (r: IdeaReading) => !r.subscription && !rebought(r) },
  subscription: { label: "A monthly fee", test: (r: IdeaReading) => r.subscription },
  cloud_no_fee: { label: "A running cloud cost with no fee", test: (r: IdeaReading) => r.cloud && !r.subscription },
  // Judged at the middle of the brief's price range: under four times the rough parts cost leaves too little.
  thin_margin: { label: "Parts leave a thin margin", test: (r: IdeaReading) => (r.price ? (r.price.low + r.price.high) / 2 < r.partsCost * 4 : r.cx >= 5) },
  licensable_trick: { label: "A trick an existing maker could license", test: (r: IdeaReading) => !!r.learns && !!r.host && r.cx <= 3 && r.index > 30 },
  parts_light: { label: "Few parts, nothing to invent", test: (r: IdeaReading) => r.cx <= 2 && !r.claim },
  parts_heavy: { label: "A lot still to build", test: (r: IdeaReading) => r.cx >= 5 },
  capital_heavy: { label: "Needs capital before it sells", test: (r: IdeaReading) => r.acts.length >= 2 || r.bulky || r.cx >= 6 },
  safety_claim: { label: "A safety or health claim to prove", test: (r: IdeaReading) => !!r.claim },
  prevention_sell: { label: "Pays to prevent something rare", test: (r: IdeaReading) => !!r.claim && !r.daily },
  trust_ask: { label: "Asks for trust it has not earned", test: (r: IdeaReading) => !!r.claim || ((r.camera || r.mic) && !r.local) },
  hard_recognition: { label: "Recognition or judgement treated as solved", test: (r: IdeaReading) => r.camera || (r.mic && (r.local || !!r.learns)) || r.judges },
  cloud_camera: { label: "A camera with a cloud behind it", test: (r: IdeaReading) => r.camera && r.cloud },
  battery_sensing: { label: "Power is an open question", test: (r: IdeaReading) => r.power === "battery" && r.senses.length >= 1 },
  patent_defence: { label: "A patent as the defence", test: (r: IdeaReading) => r.patent },
  named_buyer: { label: "A buyer you can picture", test: (r: IdeaReading) => !!r.who },
  warmth: { label: "Warmth and a human story", test: (r: IdeaReading) => r.delight },
  generic: { label: "Inside the baseline cluster", test: (r: IdeaReading) => r.index <= 30 },
  familiar_twist: { label: "A familiar product with one trick", test: (r: IdeaReading) => r.index > 30 && r.index < 60 },
  far_from_average: { label: "Far from the average", test: (r: IdeaReading) => r.index >= 75 },
} as const;
export type RuleFeature = keyof typeof RULE_FEATURES;
export const RULE_FEATURE_IDS = Object.keys(RULE_FEATURES) as RuleFeature[];
export const isRuleFeature = (v: unknown): v is RuleFeature => typeof v === "string" && v in RULE_FEATURES;

/** Every feature present in the idea. */
export const ideaFeatures = (r: IdeaReading): Set<RuleFeature> => new Set(RULE_FEATURE_IDS.filter((f) => RULE_FEATURES[f].test(r)));

/** The case-book tags an idea touches, for retrieval. Every idea here is home hardware. */
export function ideaTags(r: IdeaReading): Set<string> {
  const f = ideaFeatures(r);
  const tags = new Set<string>(["hardware", "smart-home", "consumer-tech"]);
  const add = (on: boolean, ...t: string[]) => on && t.forEach((x) => tags.add(x));
  add(r.camera, "camera", "privacy");
  add(r.mic, "microphone", "privacy");
  add(r.senses.length > 0, "sensor");
  add(r.app, "app-dependent");
  add(r.subscription, "subscription");
  add(f.has("consumable"), "consumable");
  add(!!r.claim, "safety", "health-claim", "accuracy");
  add(r.power === "battery", "battery");
  add(r.patent, "patent");
  add(f.has("one_sentence_demo") || f.has("retail_ready"), "retail-demo", "problem-solver");
  add(f.has("pricey"), "price");
  add(f.has("thin_margin"), "margin");
  add(f.has("capital_heavy") || f.has("parts_heavy"), "capital-heavy", "manufacturing");
  add(f.has("licensable_trick"), "licensing", "royalty");
  add(f.has("generic"), "competition", "mass-market");
  add(!!r.who || r.delight, "story", "founder");
  add(r.acts.length > 0, "gadget");
  const text = `${r.name} ${r.what} ${r.host ?? ""}`.toLowerCase();
  add(/kettle|kitchen|cook|stove|fridge|pantry|food|rice|mug|cup/.test(text), "kitchen");
  add(/bath|toilet|shower|pipe|tap/.test(text), "bathroom");
  add(/bed|sleep|night/.test(text), "bedroom");
  add(/lock|door|intruder|security|alarm/.test(text), "security");
  add(/light|lamp|glow|led/.test(text), "lighting");
  add(/pet|dog|cat/.test(text), "pets");
  add(/bab(y|ies)|child|kid/.test(`${text} ${r.who ?? ""}`), "baby", "toy");
  add(/story|stories|jar|loom|reading|mandarin|bedtime/.test(text), "toy", "story");
  add(/doctor|medicine|dose|clinic/.test(text), "health-claim", "accuracy");
  add(/parent|elder|older|senior/.test(`${text} ${r.who ?? ""}`), "elderly");
  return tags;
}
