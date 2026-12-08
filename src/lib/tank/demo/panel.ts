// Stage 6, demo mode: scripted Shark evaluations that behave like the characters.
// Nothing here is random. Every score comes from the idea's measured novelty index and simple
// readings of its content (how many materials, what moves, how it ships, whether it tells you
// its state), and every sentence mentions the idea's own features.
// The Sharks stay blind here too: only the content a real Shark would be shown is read
// (never the model, the set or the analogy), plus the measured novelty.
// Pure: safe on the server, in the browser and in tests.
import { TANK_SHARKS } from "../../../../config/tank/sharks";
import { dimsText } from "../ideas";
import { CONTRARIAN_ID, lensLabel, type SharkReply } from "../panel";
import { baselineIdeas, LENS_IDS, type BodenLevel, type DruckerSource, type Idea, type LensId, type PanelRank, type PanelSplit, type SharkEvaluation, type TankSession } from "../types";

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

/** The words the baseline ideas' names keep repeating, e.g. "self-watering herb pot": the product that already exists. */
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

const MECH = ["gimbal", "keel", "ballast", "striker", "chime", "pivot", "hinge", "swivel", "lever", "float", "sail", "mast", "signal arm", "rail", "chain", "pleat", "magnet", "spring", "suction cup", "clamp", "hook", "spout", "notch", "dovetail", "fin", "wick", "gauge", "grid", "divider", "reservoir", "tray"];
const PLAIN_MECH = new Set(["wick", "gauge", "grid", "divider", "reservoir", "tray"]);
const MOVING: [RegExp, string][] = [
  [/pivot/, "pivot"], [/hinge/, "hinge"], [/swivel/, "swivel"], [/lever/, "lever"], [/suction/, "suction cup"], [/magnet/, "magnet"], [/\bspring\b/, "spring"],
  [/\bfloat\b/, "float"], [/\bslid(e|es|ing)\b/, "slide"], [/\bchain\b|\blinks\b/, "chain"], [/\bmast\b|\bsail\b/, "sail"], [/\barm\b/, "arm"],
  [/striker|\bbead\b/, "striker"], [/clamp/, "clamp"], [/\bhook\b/, "hook"], [/snap|dovetail/, "snap fit"],
];

export interface IdeaReading {
  name: string;
  what: string; // the pitch's own noun phrase: "a round-bottomed herb pot that leans over when it is thirsty"
  material: string; // the material a Shark would pick on: "steel ballast disc"
  materials: number;
  solid: string; // the main solid, from the form: "sphere-bottomed bowl"
  mech: string; // the most distinctive working part: "keel" (falls back to the solid)
  newMechanism: boolean;
  moving: string[];
  cx: number; // complexity: extra materials + moving parts + metal
  fragile: string | null;
  mounts: string | null;
  flat: boolean;
  maxDim: number;
  litres: number;
  dims: string;
  glance: "far" | "near" | null; // tells you its state from a distance / only up close
  sound: boolean; // the main signal is a sound
  chore: string | null; // "every morning"
  delight: boolean;
  electronics: boolean;
  searchable: boolean; // a shopper's usual search term would still find it
  index: number; // novelty index 0-100 (measured, or estimated from content)
  measured: boolean;
  dist: number | null;
}

export function readIdea(idea: Idea, s: TankSession, cluster = clusterLabel(baselineIdeas(s).map((i) => i.name))): IdeaReading {
  const pitch = idea.pitch.trim().replace(/[.!]+$/, "");
  const m = pitch.match(/^(.*?)\s+that\s+(.*)$/i);
  const thing = (m ? m[1] : pitch.split(/[:,;]| so | which /)[0]).trim();
  const clause = m ? m[2].split(/[,;:]| and | like /)[0].trim() : "";
  const what = lower(clause.split(" ").length >= 2 ? `${thing} that ${clause}` : thing);

  const body = `${idea.description} ${idea.form} ${idea.materials.join(" ")}`.toLowerCase();
  const all = `${idea.name} ${idea.pitch} ${body}`.toLowerCase();
  const mats = idea.materials.map((x) => x.toLowerCase().split(" or ")[0].trim());
  const fragile = mats.find((x) => /\bglass(?!-filled| fibre| fiber)\b|ceramic|stoneware|porcelain|terracotta|earthenware/.test(x)) ?? null;
  const metal = mats.find((x) => /steel|stainless|alumin|brass|metal|ballast/.test(x)) ?? null;
  const moving = MOVING.filter(([re]) => re.test(body)).map(([, w]) => w);
  const solid = lower(idea.form.split(/[:,.(]| of | with |\d/)[0].replace(/^(a|an|the)\s+/i, "").trim()) || "body";
  const found = MECH.find((w) => new RegExp(`\\b${w}`).test(all));
  const talk = `${idea.pitch} ${idea.description}`.toLowerCase();
  const plain = talk.replace(/\b(no|not|without|nothing to|never)\s+(\w+\s+){0,2}?(electronics?|sensors?|batter(y|ies)|power|charge|app)\b/g, "");
  const sound = /you hear|chime|\btaps?\b|\bsound|\bclick|\bring(s|ing)?\b out/.test(talk);
  const far = /across the (kitchen|room)|from across|at a glance|you hear|before you see/.test(talk);
  const near = /\bshows?\b|tells you|is the signal|readable|you can see/.test(talk);
  const d = idea.dimensions;
  const p = s.novelty?.points[idea.id];
  const overlap = tokens(`${thing} ${idea.name}`).filter((t) => cluster.words.includes(t)).length;
  const delight = /satisfying|delight|playful|\blike (a|an|the)\b|rights itself|stands back up|fun to|to watch/.test(talk);
  const newMechanism = moving.length > 0 || (!!found && !PLAIN_MECH.has(found));
  const estimate = clamp(50 - (overlap >= 2 ? 25 : 0) + Math.min(30, 10 * moving.length + (newMechanism ? 10 : 0)) + (delight ? 10 : 0), 5, 95);

  return {
    name: idea.name,
    what,
    material: fragile ?? metal ?? mats[mats.length - 1] ?? "main material",
    materials: mats.length,
    solid,
    mech: found ?? solid,
    newMechanism,
    moving,
    cx: Math.max(0, mats.length - 2) + moving.length + (metal ? 1 : 0),
    fragile,
    mounts: (talk.match(/suction cup|hook|clamp|screw|adhesive|magnet/) ?? [null])[0],
    flat: /flat-?pack|ships flat|folds? flat|\bnest(s|ed|ing)?\b|stack(s|able|ed)?\b/.test(talk),
    maxDim: Math.max(d.length_mm, d.width_mm, d.height_mm),
    litres: (d.length_mm * d.width_mm * d.height_mm) / 1e6,
    dims: dimsText(idea),
    glance: far ? "far" : near ? "near" : null,
    sound,
    chore: (talk.match(/every (morning|day|evening|week)|each (morning|day)|\bdaily\b/) ?? [null])[0],
    delight,
    electronics: /\b(sensor|battery|batteries|bluetooth|wi-?fi|usb|motor|led|app)\b/.test(plain),
    searchable: cluster.words.length === 0 || overlap >= Math.min(2, cluster.words.length),
    index: p ? p.index : estimate,
    measured: !!p,
    dist: p ? p.dist : null,
  };
}

// ---------- shared scoring ----------

/** The Contrarian's penalty: nothing above an index of about 70, then one point for every 5.5 the index falls (9 for a typical baseline idea at 20). */
export const demoPenalty = (index: number) => clamp(Math.round((70 - index) / 5.5), 0, 10);

const BAND: Record<BodenLevel, [number, number]> = { derivative: [1, 2], combinational: [3, 5], exploratory: [6, 8], transformational: [9, 10] };
/** Each Shark draws Boden's lines in a slightly different place: [combinational from, exploratory from, transformational from]. */
const BODEN_CUTS: Record<string, [number, number, number]> = { parks: [31, 56, 85], bucks: [31, 56, 95], sparks: [31, 56, 85], snarks: [41, 66, 90] };
function boden(sharkId: string, index: number): BodenLevel {
  const [c, e, t] = BODEN_CUTS[sharkId] ?? BODEN_CUTS.parks;
  return index >= t ? "transformational" : index >= e ? "exploratory" : index >= c ? "combinational" : "derivative";
}
const noveltyScore = (level: BodenLevel, index: number, shift = 0) => clamp(Math.round(1 + index * 0.085) + shift, BAND[level][0], BAND[level][1]);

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
  label: string; // "self-watering herb pot"
  search: string; // "herb pot"
  generic: boolean; // index 30 or below: inside the baseline cluster
  pick: (slot: string, patterns: string[]) => string;
  noElectronics: boolean;
}
const movingText = (r: IdeaReading) => andList(r.moving.map(an));
const materialsText = (r: IdeaReading) => `${num(r.materials)} material${r.materials === 1 ? "" : "s"}`;

// ---------- Parks: listings, search, competition ----------

function parks(c: Ctx): Omit<Eval, "option"> {
  const { r, label, search, generic, pick } = c;
  const level = boden("parks", r.index);
  const photo = !r.sound && (r.delight || r.glance === "far" || !!r.mounts || r.newMechanism);
  const desirability = clamp(6 + (photo && !generic ? 1 : 0) - (r.sound ? 1 : 0) - (generic ? 2 : 0), 1, 10);
  const feasibility = clamp(8 - Math.round(r.cx / 2), 1, 10);
  const viability = generic ? 3 : clamp(7 - (r.searchable ? 0 : 2) - (r.sound ? 1 : 0), 1, 10);
  const market_need = generic ? 6 : r.searchable ? 8 : 6;
  const space = /stays? (empty|free|clear)|completely free|saves? space|off the (sill|counter|floor|desk)/.test(r.what);
  const drucker: DruckerSource = !generic && space ? "demographics" : "process_need";
  const stance = viability >= 6 && desirability >= 6 ? "in" : "out";
  return {
    desirability,
    desirability_why: generic
      ? pick("d", [`In a thumbnail ${r.name} is one more ${label}, and a shopper scrolls straight past it.`, `Put ${r.name} on page one and nobody can tell it from the listing above it.`])
      : r.sound
        ? pick("d", [`The best thing about ${r.name} is a sound, and you cannot photograph a sound.`, `A shopper cannot hear a thumbnail, so the point of ${r.name} never reaches the listing.`])
        : photo
          ? pick("d", [`The first photo can show ${r.what}, so the difference survives the thumbnail.`, `The ${r.mech} is visible in a small photo, and that is what stops the scroll.`])
          : `${r.name} is different, but only once you have read the description.`,
    feasibility,
    feasibility_why:
      r.cx <= 1
        ? `${cap(materialsText(r))} and nothing that moves: it can be on the page within a season.`
        : r.cx <= 3
          ? `The ${r.material} adds a supplier, but it is still a one-season launch.`
          : `${cap(movingText(r))}, plus ${materialsText(r)}: expect the launch to slip, and the listing to open with no reviews.`,
    viability,
    viability_why: generic
      ? pick("v", [`Page one for "${label}" is already full, and the only lever left is price.`, `I count hundreds of listings for a ${label}; ${r.name} could only compete on price.`])
      : !r.searchable
        ? pick("v", [`Nobody types "${r.name.toLowerCase()}", so every sale has to be explained before it can be found.`, `There is no search term for ${r.what}, so you would pay for every click.`])
        : pick("v", [`It is still found under "${search}", and it looks like nothing else on that page: a gap on page one.`, `Searchable under "${search}" and visibly different, so it can hold its price while the copies catch up.`]),
    market_need,
    market_need_why: generic
      ? `The searches are there every month, and so are the listings that already answer them.`
      : drucker === "demographics"
        ? `More shoppers live in small homes every year and search for anything that frees a surface, which ${r.name} does.`
        : r.searchable
          ? `Shoppers already type this complaint, and no listing on page one answers it the way ${r.name} does.`
          : `The complaint is real, but shoppers describe it in other words, so ${r.name} has to borrow a search term.`,
    drucker_source: drucker,
    novelty: noveltyScore(level, r.index),
    novelty_why:
      level === "derivative"
        ? `Search "${label}" and this is the first result, and the second, and the third.`
        : level === "transformational"
          ? `I cannot find another listing for ${r.what}.`
          : `I can find the parts of this on page one, but not put together around ${an(r.mech)}.`,
    boden_level: level,
    generic_penalty: 0,
    stance,
    verdict:
      stance === "in"
        ? pick("verdict", [`I would list ${r.name} under "${search}" and lead with a photo of the ${r.mech}. That is a gap on page one, and I am in.`, `${r.name} passes the thumbnail test: you can see what it does before you read a word. I am in.`])
        : generic
          ? `I have watched this exact listing race to the bottom. ${r.name} joins a full page with nothing to tell it apart but the price, so I am out.`
          : !r.searchable || r.sound
            ? `I like ${r.name} more than I can sell it. Until someone tells me what a shopper types to find it, I am out.`
            : `${r.name} is a fair product with a difference nobody can see. I am out until the first photo can tell the story.`,
    question: generic
      ? `There are hundreds of these already. What would make a shopper pick yours on page one?`
      : r.sound
        ? `How do you show a sound in a listing photo?`
        : !r.searchable
          ? `What does a shopper type into the search bar to find ${r.name}?`
          : pick("q", [`Which search term do you list ${r.name} under, and what does page one for that term look like today?`, `What is the first photo, and does it show the ${r.mech} doing its job?`]),
  };
}

// ---------- Bucks: unit cost, tooling, margin, returns ----------

function bucks(c: Ctx): Omit<Eval, "option"> {
  const { r, label, generic, pick } = c;
  const level = boden("bucks", r.index);
  const ruledOut = r.electronics && c.noElectronics;
  const feasibility = clamp(9 - Math.round(r.cx * 1.25) - (ruledOut ? 3 : 0), 1, 10);
  const bulky = r.maxDim >= 350 || r.litres >= 3;
  const viability = clamp(7 - (r.cx >= 4 ? 2 : r.cx >= 2 ? 1 : 0) - (r.fragile ? 1 : 0) - (bulky ? 1 : 0) + (r.flat ? 1 : 0), 1, 10);
  const desirability = clamp(6 + (r.glance === "far" ? 1 : 0) - (generic ? 1 : 0), 1, 10);
  const market_need = generic ? 5 : r.cx >= 4 ? 6 : 7;
  const drucker: DruckerSource = !generic && /living hinge|origami|two-shot|flat sheet/.test(`${r.what} ${r.material} ${r.solid}`) ? "new_knowledge" : "process_need";
  const stance = feasibility >= 6 && viability >= 5 ? "in" : "out";
  return {
    desirability,
    desirability_why: generic
      ? `A ${label} sells every week, at the lowest price on the page.`
      : r.glance === "far"
        ? `A product that explains itself from across a room needs less advertising, and that is worth a point.`
        : `People would pay for ${r.what}, but I want the price tested before the mould is cut.`,
    feasibility,
    feasibility_why: ruledOut
      ? `The brief rules out electronics and ${r.name} needs them.`
      : r.cx <= 1
        ? `${cap(materialsText(r))}, no moving parts: one mould family and a first batch this quarter.`
        : r.moving.length === 0
          ? `${cap(materialsText(r))} including the ${r.material}: that is a second supplier before one unit ships.`
          : `I count ${materialsText(r)} and ${num(r.moving.length)} moving part${r.moving.length === 1 ? "" : "s"} (${movingText(r)}): each is a mould, a supplier and a way to fail.`,
    viability,
    viability_why: generic
      ? `Cheapest thing on the table: ${materialsText(r)}, a known cost and a thin margin, and thin is still a margin.`
      : r.fragile
        ? `The ${r.fragile} means breakage in the post, and returns come straight out of the margin.`
        : r.cx >= 4
          ? `The retail price in the brief does not stretch to ${movingText(r)}; I cannot get the landed cost under a quarter of it.`
          : bulky
            ? `At ${r.dims} it ships as a parcel, and the postage comes out of the margin.`
            : r.flat
              ? `It ships flat or nested, so the postage is small and the margin survives.`
              : `The cost sheet works if the ${r.material} can be bought in small quantities.`,
    market_need,
    market_need_why: generic
      ? `The need is proven by what already sells, and so is the competition.`
      : drucker === "new_knowledge"
        ? `It is made in a way this category has not used, and a new process is an opening for as long as it stays new.`
        : `People already lose money to this problem every time it happens, which is the only kind of need I can put a number on.`,
    drucker_source: drucker,
    novelty: noveltyScore(level, r.index),
    novelty_why:
      level === "derivative"
        ? `Nothing new, which is also why I can cost it in ten minutes.`
        : level === "transformational"
          ? `I have no comparable product to cost ${r.name} against, and that is what new looks like on a spreadsheet.`
          : level === "exploratory"
            ? `${cap(an(r.mech))} is a known principle; using it here is new, and no supplier has quoted for it before.`
            : `Known parts, put together in a way I have not costed before.`,
    boden_level: level,
    generic_penalty: 0,
    stance,
    verdict:
      stance === "in"
        ? generic
          ? `${r.name} will make money slowly: ${materialsText(r)}, one mould, no surprises. I am in for a small first batch and nothing more.`
          : pick("verdict", [`${r.name} is ${materialsText(r)} and ${r.moving.length ? num(r.moving.length) + " moving part" + (r.moving.length === 1 ? "" : "s") : "nothing that moves"}, so I can get to a landed cost today. Find a cheaper way to ship the ${r.material} and I am in.`, `I can cost ${r.name} this afternoon, which is more than I can say for most pitches. Keep the ${r.material} under control and I am in.`])
        : r.cx >= 4
          ? pick("verdict", [`I like ${r.name} and I cannot make the numbers work. ${cap(movingText(r))} on a first batch of a few hundred is where margins go to die, so I am out.`, `Count with me: ${materialsText(r)}, ${movingText(r)}. That is too many ways to fail before ${r.name} has sold one unit, so I am out.`])
          : `Show me the landed cost of ${r.name} and I will listen again. Today it is a story without a cost sheet, and I am out.`,
    question: generic
      ? `What stops a competitor selling the same ${label} for a dollar less next month?`
      : r.fragile
        ? `What is the breakage rate on the ${r.fragile} in the post, and who pays for the replacement?`
        : r.cx >= 4
          ? `Which of the ${materialsText(r)} can you drop without losing the ${r.mech}?`
          : `What does one ${r.name} cost to land at the first-batch quantity, with the ${r.material} included?`,
  };
}

// ---------- Sparks: the person, the habit, the first month ----------

function sparks(c: Ctx): Omit<Eval, "option"> {
  const { r, label, generic, pick } = c;
  const level = boden("sparks", r.index);
  const fresh = r.index >= 60;
  const desirability = clamp(5 + (r.glance === "far" ? 2 : r.glance === "near" ? 1 : 0) + (r.delight ? 1 : 0) + (fresh ? 1 : 0) - (r.chore ? 2 : 0) - (generic ? 1 : 0), 1, 10);
  const feasibility = clamp(8 - (r.mounts ? 1 : 0) - (r.moving.length >= 3 ? 1 : 0), 1, 10);
  const viability = clamp(5 + (r.delight ? 1 : 0) + (r.glance ? 1 : 0) + (fresh ? 1 : 0) - (r.chore ? 1 : 0) - (generic ? 1 : 0), 1, 10);
  const market_need = clamp(6 + (r.glance ? 1 : 0) + (fresh ? 1 : 0) - (generic ? 2 : 0) - (r.chore ? 1 : 0), 1, 10);
  const drucker: DruckerSource = generic ? "process_need" : r.glance ? "incongruity" : r.delight ? "perception" : "process_need";
  const stance = desirability >= 7 && !r.chore ? "in" : "out";
  return {
    desirability,
    desirability_why: r.chore
      ? `It asks for something ${r.chore}, which is a new chore, and I have watched people drop those within three weeks.`
      : generic
        ? `People buy one, use it for a fortnight and stop noticing it; nobody would miss it.`
        : r.glance === "far"
          ? pick("d", [`You never have to go and check ${r.name}: you notice what it needs in passing, with your hands full.`, `The person in the brief can tell what ${r.name} needs without stopping what they are doing.`])
          : r.glance === "near"
            ? `It tells you what it needs, but you have to walk over and look.`
            : `It answers the problem, but nothing about it would make someone reach for it.`,
    feasibility,
    feasibility_why: r.mounts
      ? `Everything depends on the ${r.mounts}: if that lets go once in a real home, ${r.name} goes in a drawer.`
      : r.moving.length >= 3
        ? `${cap(num(r.moving.length))} things have to keep working in a real home: ${movingText(r)}.`
        : `Nothing to set up and nothing to learn: you put it down and use it.`,
    viability,
    viability_why: r.chore
      ? `If it is in a drawer by week three, nobody recommends it.`
      : generic
        ? `Nobody has ever shown a visitor their ${label}; it gets bought once, on price.`
        : r.delight
          ? pick("v", [`People would show ${r.name} to visitors, and that is the cheapest advertising there is.`, `Someone will say "watch this" about the ${r.mech}, and products like that sell themselves.`])
          : `People would keep it, but I cannot see them talking about it.`,
    market_need,
    market_need_why: generic
      ? `The need is real, but the people in the brief already own one of these and the problem has not gone away.`
      : drucker === "incongruity"
        ? `The category assumes people will go and check; the brief says they do not, and ${r.name} is built for what they actually do.`
        : drucker === "perception"
          ? `It turns a chore into something people enjoy watching, and that changes how the job feels.`
          : `It goes at the problem in the brief, though I would want to watch five people live with it before I believed that.`,
    drucker_source: drucker,
    novelty: noveltyScore(level, r.index),
    novelty_why:
      level === "derivative"
        ? `I have seen this in almost every home I have visited.`
        : level === "transformational"
          ? `People do not expect ${r.what}, and they would still understand it on sight.`
          : level === "exploratory"
            ? `It finds a new corner of something people already understand.`
            : `Familiar pieces, but the person using it would feel the difference.`,
    boden_level: level,
    generic_penalty: 0,
    stance,
    verdict:
      stance === "in"
        ? pick("verdict", [
            `Picture the person in the brief, hands full, glancing over: ${r.name} has already told them what it needs. That is still happening on day thirty, so I am in.`,
            `${r.name} asks nothing of the person who owns it and gives them something to show a visitor. Those are the two things that survive the first month, so I am in.`,
            `I would put ${r.name} in five homes tomorrow and expect the ${r.mech} to still be doing its job next month. I am in.`,
          ])
        : r.chore
          ? `I once backed a product that asked for one small action a day, and eight buyers in ten gave up. ${r.name} asks for the same thing ${r.chore}, so I am out.`
          : generic
            ? `Nobody in the brief is waiting for another ${label}; most of them already own one. I am out.`
            : `I can see who buys ${r.name}, but not who is still using it on day thirty. I am out until I have watched someone live with it.`,
    question: r.chore
      ? `What happens on the first morning they forget?`
      : generic
        ? `What does ${r.name} do on day thirty that the one they already own does not?`
        : r.mounts
          ? `What happens the first time the ${r.mounts} lets go?`
          : pick("q", [`Who is still using ${r.name} on day thirty, and what did it replace in their routine?`, `Would the owner ever point ${r.name} out to a visitor, and what would they say?`]),
  };
}

// ---------- Snarks, the Contrarian: punish the generic ----------

function snarks(c: Ctx): Omit<Eval, "option"> {
  const { r, label, generic, pick } = c;
  const level = boden("snarks", r.index);
  const penalty = demoPenalty(r.index);
  const mid = !generic && r.index < 60;
  const desirability = generic ? 3 : mid ? 5 : r.index < 85 ? 6 : 7;
  const feasibility = generic ? 8 : clamp(7 - (r.cx >= 4 ? 1 : 0), 1, 10);
  const viability = generic ? 2 : mid ? 5 : r.index >= 90 ? 8 : 7;
  const market_need = generic ? 2 : clamp(6 + (r.index >= 85 ? 1 : 0) + (r.newMechanism ? 1 : 0) - (mid ? 1 : 0), 1, 10);
  const drucker: DruckerSource = r.index <= 40 ? "none" : r.newMechanism ? "incongruity" : "process_need";
  const stance = penalty === 0 ? "in" : "out";
  return {
    desirability,
    desirability_why: generic ? `People want the problem solved; they do not want another ${label}.` : mid ? `Some would want it, and most would not notice it is different.` : `People would stop and look at ${r.name}, which almost never happens.`,
    feasibility,
    feasibility_why: generic ? `Of course it can be made. Everyone already makes it.` : r.cx >= 4 ? `The ${r.mech} is the idea and also the risk: it has to work in a home, not just in the drawing.` : `${cap(an(r.solid))} and the ${r.material}: unusual, not difficult.`,
    viability,
    viability_why: generic ? `${r.name} joins a price war late, with nothing to fight with.` : mid ? `A ${label} with a twist is copied within a month.` : `Nobody can undercut a product they have not thought of, so the ${r.mech} buys ${r.name} a year, maybe two.`,
    market_need,
    market_need_why:
      drucker === "none"
        ? `The need exists and has been met several hundred times, which is not an opening.`
        : drucker === "incongruity"
          ? `The ${label} has had years to solve this and has not: what the category promises and what happens are two different things.`
          : `The problem in the brief is real; whether this is the answer is a separate question.`,
    drucker_source: drucker,
    novelty: noveltyScore(level, r.index, -1),
    novelty_why:
      level === "derivative"
        ? pick("n", [`Resembles the ${label} that every shop already lists. It is the ${label}.`, `Resembles every ${label} already on sale: ${an(r.mech)}, ${an(r.solid)}, nothing else.`])
        : level === "combinational"
          ? `Resembles a ${label} with one new trick, the ${r.mech}.`
          : level === "exploratory"
            ? `Resembles a ${label} only from a distance: the ${r.mech} is not on that shelf.`
            : `Nothing I can name: the nearest thing on the shelf is a ${label}, and nobody is selling ${r.what}.`,
    boden_level: level,
    generic_penalty: penalty,
    stance,
    verdict:
      penalty >= 8
        ? pick("verdict", [`This is the ${label}. I have seen it before, I will see it again next week, and I am taking ${penalty} points off.`, `${r.name} is what you get when you ask for the average. I am taking ${penalty} points off for it and I am out.`])
        : penalty >= 3
          ? `${r.name} is a ${label} with one new trick. The trick is not enough, so I am taking ${penalty} points off and I am out.`
          : penalty > 0
            ? `${r.name} is closer to the ${label} than it thinks it is, so ${penalty} point${penalty === 1 ? "" : "s"} off. The ${r.mech} is the only part I have not seen before.`
            : pick("verdict", [`I tried to name the product ${r.name} copies and could not. That does not happen often, so I am in.`, `For once I cannot say I have seen it before: the ${r.mech} in ${r.name} is new to me. I am in, and I will not say that twice.`]),
    question:
      penalty >= 8
        ? `There are hundreds of these. Why make one more?`
        : penalty > 0
          ? `Take away the ${r.mech}. What is left that I cannot already buy?`
          : pick("q", [`How long before the ${label} sellers copy the ${r.mech}, and what do you have ready when they do?`, `What is the second product, once everyone has copied this one?`]),
  };
}

const JUDGES: Record<string, (c: Ctx) => Omit<Eval, "option">> = { parks, bucks, sparks, snarks };

/** One Shark's scripted reply for the options, in the shape the model is asked for. */
export function demoSharkReply(s: TankSession, sharkId: string, options: Idea[]): SharkReply {
  const cluster = clusterLabel(baselineIdeas(s).map((i) => i.name));
  const picker = new Picker(sharkId);
  const noElectronics = /no (electronics|batter)/i.test((s.brief?.constraints ?? []).join(" "));
  const judge = JUDGES[sharkId] ?? parks;
  return {
    evaluations: options.map((idea, k) => {
      const r = readIdea(idea, s, cluster);
      const e = judge({ r, label: cluster.label, search: cluster.search, generic: r.index <= 30, pick: (slot, patterns) => picker.pick(slot, r.name, patterns), noElectronics });
      return { option: k + 1, ...e, generic_penalty: sharkId === CONTRARIAN_ID ? e.generic_penalty : 0 };
    }),
  };
}

// ---------- the recommendation ----------

const TEST_FIRST: Record<LensId, (name: string) => string> = {
  desirability: (n) => `put a rough model of ${n} in front of five people who match the brief and watch whether they reach for it`,
  feasibility: (n) => `build one working ${n} and see whether it survives a week of real use`,
  viability: (n) => `get one supplier quote for ${n} at the first-batch quantity and check it against the retail price in the brief`,
  market_need: (n) => `search for the complaint ${n} solves and count the listings that already answer it`,
  novelty: (n) => `show ${n} next to the three nearest existing products and ask a stranger to say what is different`,
};

export interface RecommendInput {
  ranking: PanelRank[];
  evaluations: SharkEvaluation[];
  splits: PanelSplit[];
  controlId: string | null;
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
      ? `The baseline control came first: the platform ideas did not beat the obvious answer this time. ${name} leads on ${lensLabel(best).toLowerCase()} (${top.lens[best].toFixed(1)}) even after the Contrarian took ${top.penalty} point${top.penalty === 1 ? "" : "s"} off, which says the shortlisted ideas need another round in the Idea Tree before any of them is worth a first batch.`
      : `It leads on ${lensLabel(best).toLowerCase()} (${top.lens[best].toFixed(1)}) and ${lensLabel(second).toLowerCase()} (${top.lens[second].toFixed(1)}), and ${top.ins === sharks ? `all ${num(sharks)} Sharks are in` : `${num(top.ins)} of the ${num(sharks)} Sharks ${top.ins === 1 ? "is" : "are"} in`}${top.penalty ? `, even after the Contrarian took ${top.penalty} point${top.penalty === 1 ? "" : "s"} off for sitting close to the baseline` : ", with nothing taken off by the Contrarian"}.`;
  const doubt = doubter
    ? split
      ? ` The open argument is ${lensLabel(split.lens).toLowerCase()}: ${sharkName(split.low.shark_id)} gives it ${split.low.score} and ${sharkName(split.high.shark_id)} gives it ${split.high.score}.`
      : ` Its weakest lens is ${lensLabel(weakest).toLowerCase()} (${top.lens[weakest].toFixed(1)}), where ${sharkName(doubter.shark_id)} gives it ${doubter.scores[weakest]}.`
    : "";
  const test = ` Test that first: ${TEST_FIRST[split?.lens ?? weakest](name)}.`;
  const close = !runner ? " It was the only idea judged, so treat the score as a first reading, not a comparison." : runner.idea_id !== controlId && top.total - runner.total <= 2 ? ` ${nameOf(runner.idea_id)} is only ${(top.total - runner.total).toFixed(1)} points behind and is worth keeping alive.` : "";
  return { rationale: `${lead}${doubt}${test}${close}` };
}
