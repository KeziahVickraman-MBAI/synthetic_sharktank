// Stage 2 (Explore) helpers that need no server: the words a what-if card is filled from, drawing
// a hand from the deck, drawing wild-card personas, and the checks a model's reply must pass.
// Pure functions (no "server-only"), so the browser and the tests can import them.
import { PERSONA_DECK, PERSONA_REALMS, type DeckPersona, type PersonaRealm } from "../../../config/tank/personas";
import { EXAMPLE_ANSWERS } from "../../../config/tank/questions";
import { RULEBREAK_TEMPLATES, type DealKind, type RuleBreakTemplate } from "../../../config/tank/rulebreak-cards";
import { buildBrief } from "./brief";
import { EXAMPLE_CARDS, EXAMPLE_PERSONAS } from "./demo/example";
import type { Brief, Persona, Provocation, TankSession } from "./types";

export type { DealKind };
export const DEAL_KINDS: DealKind[] = ["goal", "constraint", "environment", "borrow"];
export const HAND_SIZE = DEAL_KINDS.length; // 4: one card of each kind
export const WILDCARD_SIZE = 3;

/** A card or persona before it is given an id and a source (the shape a model returns). */
export interface CardDraft {
  kind: DealKind;
  title: string;
  text: string;
}
export interface PersonaDraft {
  name: string;
  world: string;
  lens: string;
}

/** The brief, the provocation and the persona lock once generation has started (same rule as actions.ts). */
export const playLocked = (s: Pick<TankSession, "runs" | "ideas">) => s.runs.length > 0 || s.ideas.length > 0;

// ---------- the brief's own words ----------

const clean = (t: string) => t.replace(/\s+/g, " ").trim();
const stripEnd = (t: string) => t.replace(/[\s.,;:!?…]+$/, "");
/** Double quotes inside a phrase become single quotes, so the phrase can be quoted itself. */
const innerQuotes = (t: string) => t.replace(/["“”]/g, "'");
const stripAsides = (t: string) => clean(t.replace(/\s*\([^()]*\)/g, ""));

const ABBREVIATION = /(?:\b(?:e\.g|i\.e|etc|approx|vs|mr|mrs|ms|dr|prof)|\b[A-Za-z])\.$/i;

/** The first sentence of the first line, without its full stop. Knows "e.g." is not the end of a sentence. */
export function firstSentence(text: string): string {
  const line = (text.split(/\n+/).map(clean).find(Boolean) ?? "").replace(/^[-•*]\s*|^\d+[.)]\s+/, "");
  for (const m of line.matchAll(/[.!?]+["'”’)\]]*\s+/g)) {
    const next = line[m.index + m[0].length] ?? "";
    if (/[a-z]/.test(next)) continue; // the next word starts in lower case: not a sentence break
    if (m[0].startsWith(".") && ABBREVIATION.test(line.slice(0, m.index + 1))) continue;
    return stripEnd(line.slice(0, m.index));
  }
  return stripEnd(line);
}

const BOUNDARY = /,\s|;\s|:\s|\s[-–—]\s|\s(?:who|that|which|while|when|where|because|so that|so|but|and|if|since|although|unless|until)\s/gi;

/** Shorten a phrase to at most `max` characters: at the last clause boundary that fits, else at a word with an ellipsis. */
export function shorten(text: string, max: number, min = 12): string {
  const t = clean(text);
  if (t.length <= max) return t;
  let cut = -1;
  for (const m of t.matchAll(BOUNDARY)) if (m.index >= min && m.index <= max) cut = m.index;
  if (cut > 0) return stripEnd(t.slice(0, cut));
  const space = t.lastIndexOf(" ", max - 1);
  return `${stripEnd(t.slice(0, space > min ? space : max - 1))}…`;
}

// Words a brief answer commonly starts with. Only these lose their capital letter mid-sentence,
// so a proper noun ("London commuters", "HDB residents") keeps its own.
const COMMON_FIRST_WORDS = new Set(
  (
    "a an the this that these those my our your their his her its some many most all any each every one two three both " +
    "on in at under inside outside outdoors indoors next near beside by between behind above below during while when after before with without from around across along over through anywhere everywhere wherever " +
    "people person parents parent mums mothers dads fathers families family children kids toddlers babies teenagers teens students pupils teachers adults women men girls boys grandparents carers " +
    "anyone everyone someone owners users workers staff employees commuters cyclists runners walkers hikers campers travellers travelers tourists drivers riders swimmers climbers gardeners cooks chefs bakers renters tenants homeowners shoppers sellers makers players " +
    "home office busy young old older elderly new first-time small large big tall short city urban rural remote working retired single keen casual serious regular frequent occasional daily weekend night early late amateur professional " +
    "dog cat pet plant coffee tea flat apartment house kitchen bathroom bedroom living garden balcony car bus train bike bicycle desk sofa bed table shelf floor wall window door front back " +
    "school university college gym park beach shop shops market hospital clinic restaurant cafe hotel airport station street road usually mostly mainly often sometimes always typically used carried worn kept stored held we they it he she you"
  ).split(" "),
);

function lowerFirst(t: string): string {
  const first = t.match(/^[A-Z][a-z'’-]*(?=[\s,]|$)/)?.[0];
  return first && COMMON_FIRST_WORDS.has(first.toLowerCase()) ? t[0].toLowerCase() + t.slice(1) : t;
}

export interface BriefSlots {
  user: string; // "adults whose elderly parent lives alone in a flat across town"
  problem: string; // "They cannot tell from afar whether their parent's day is going normally"
  place: string; // "the parent's kitchen and living room"
  constraints: string[]; // as written: "No monthly subscription"
  budget: string; // "First batch of 300 units for under SGD 12,000"
}

/** Short phrases taken from the brief's own words, ready to drop into a card template. */
export function briefSlots(b: Brief): BriefSlots {
  const user = stripAsides(firstSentence(b.target_user)).replace(/^(?:(?:it|this|that)(?:'s|’s| is)\s+)?for\s+/i, "");
  return {
    user: lowerFirst(shorten(innerQuotes(user), 72)),
    problem: shorten(innerQuotes(firstSentence(b.problem)), 120),
    place: lowerFirst(shorten(innerQuotes(stripAsides(firstSentence(b.context_of_use))), 64)),
    constraints: b.constraints.map((c) => shorten(innerQuotes(stripEnd(clean(c))), 90)).filter(Boolean),
    budget: shorten(innerQuotes(firstSentence(b.budget)), 90),
  };
}

// ---------- filling a template ----------

const SLOT = /\{(user|problem|place|constraint|budget)\}/g;
type SlotName = "user" | "problem" | "place" | "constraint" | "budget";

/** The slots a template uses, in the order they appear. */
export const slotsIn = (tpl: Pick<RuleBreakTemplate, "text">): SlotName[] => [...new Set([...tpl.text.matchAll(SLOT)].map((m) => m[1] as SlotName))];

const hasSlot = (slots: BriefSlots, name: SlotName) => (name === "constraint" ? slots.constraints.length > 0 : slots[name].length > 0);
/** True when the brief has words for every slot the template uses. */
export const canFill = (tpl: RuleBreakTemplate, slots: BriefSlots) => slotsIn(tpl).every((n) => hasSlot(slots, n));

// A card that says "pretend this rule was never written" should not pick the safety rule when another will do.
const SAFETY = /\b(safe|safety|swallow|chok|toxic|sharp|burn|fire|flamm|allerg|medical|legal|law|regulat|child|baby|toddler)/i;
const SUSPENDS_A_RULE = new Set(["constraint-tear", "constraint-swap"]);

/** Fill a template from the brief's words. `random` chooses which constraint is quoted. */
export function fillTemplate(tpl: RuleBreakTemplate, slots: BriefSlots, random: () => number = Math.random): CardDraft {
  let pool = slots.constraints;
  if (SUSPENDS_A_RULE.has(tpl.key)) {
    const calm = pool.filter((c) => !SAFETY.test(c));
    if (calm.length) pool = calm;
  }
  const constraint = pool[Math.floor(random() * pool.length)] ?? "";
  const text = tpl.text.replace(SLOT, (_, name: SlotName) => (name === "constraint" ? constraint : slots[name]));
  return { kind: tpl.kind, title: tpl.title, text };
}

// ---------- what has been dealt ----------

/** Compare titles, names and texts without case or punctuation. */
export const sameKey = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** A small seeded random number generator, so one session always shuffles the same way. */
export function seededRandom(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  let a = (h ^ (h >>> 16)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type PlaySession = Pick<TankSession, "id" | "example" | "brief" | "play">;

/** The session still holds the example brief as written (not an edited copy of it). */
export function isExampleBrief(s: Pick<TankSession, "example" | "brief">): boolean {
  if (!s.example || !s.brief) return false;
  const ex = buildBrief(EXAMPLE_ANSWERS);
  return s.brief.target_user === ex.target_user && s.brief.problem === ex.problem && s.brief.context_of_use === ex.context_of_use;
}

const dealtTitles = (s: PlaySession) => new Set(s.play.cards.map((c) => sameKey(c.title)));
const dealtNames = (s: PlaySession) => new Set(s.play.personas.map((p) => sameKey(p.name)));

/** Deck templates not yet dealt in this session that this brief has the words for, by kind. */
export function templatesLeft(s: PlaySession): Record<DealKind, RuleBreakTemplate[]> {
  const slots = s.brief ? briefSlots(s.brief) : null;
  const used = dealtTitles(s);
  const left = (kind: DealKind) => RULEBREAK_TEMPLATES.filter((t) => t.kind === kind && !used.has(sameKey(t.title)) && !!slots && canFill(t, slots));
  return { goal: left("goal"), constraint: left("constraint"), environment: left("environment"), borrow: left("borrow") };
}

const exampleHandPending = (s: PlaySession) => isExampleBrief(s) && !EXAMPLE_CARDS.some((c) => dealtTitles(s).has(sameKey(c.title)));
const exampleCastPending = (s: PlaySession) => isExampleBrief(s) && !EXAMPLE_PERSONAS.some((p) => dealtNames(s).has(sameKey(p.name)));

/** Four cards from the deck, one of each kind, none dealt before in this session. Null when the deck has run out. */
export function deckHand(s: PlaySession, random: () => number = seededRandom(`${s.id}:deal:${s.play.deals}`)): CardDraft[] | null {
  if (!s.brief) return null;
  const slots = briefSlots(s.brief);
  const left = templatesLeft(s);
  const leadSlots = new Set<SlotName>();
  const hand: CardDraft[] = [];
  for (const kind of DEAL_KINDS) {
    if (!left[kind].length) return null;
    // Prefer a card that quotes a part of the brief this hand has not quoted yet.
    const fresh = left[kind].filter((t) => !leadSlots.has(slotsIn(t)[0]));
    const pool = fresh.length ? fresh : left[kind];
    const tpl = pool[Math.floor(random() * pool.length)];
    leadSlots.add(slotsIn(tpl)[0]);
    hand.push(fillTemplate(tpl, slots, random));
  }
  return hand;
}

/** What demo mode deals: the hand-written example cards first for the example brief, then the deck. */
export function demoDeal(s: PlaySession, random?: () => number): { cards: CardDraft[] } | null {
  if (exampleHandPending(s)) return { cards: EXAMPLE_CARDS.map((c) => ({ kind: c.kind as DealKind, title: c.title, text: c.text })) };
  const cards = deckHand(s, random);
  return cards && { cards };
}

/** How many more hands demo mode can deal in this session before the deck runs out. */
export function demoDealsLeft(s: PlaySession): number {
  const left = templatesLeft(s);
  return Math.min(...DEAL_KINDS.map((k) => left[k].length)) + (exampleHandPending(s) ? 1 : 0);
}

const personasLeft = (s: PlaySession): DeckPersona[] => {
  const used = dealtNames(s);
  return PERSONA_DECK.filter((p) => !used.has(sameKey(p.name)));
};

/** Three personas from the deck, from different realms where possible, none dealt before. Null when the deck has run out. */
export function deckPersonas(s: PlaySession, random: () => number = seededRandom(`${s.id}:wild:${s.play.wildcards}`)): PersonaDraft[] | null {
  const left = personasLeft(s);
  if (left.length < WILDCARD_SIZE) return null;
  const picked: DeckPersona[] = [];
  while (picked.length < WILDCARD_SIZE) {
    const rest = left.filter((p) => !picked.includes(p));
    const count = (r: PersonaRealm) => rest.filter((p) => p.realm === r).length;
    // The fullest realms first (so the deck empties evenly), skipping realms already in this draw.
    const unseen = PERSONA_REALMS.filter((r) => count(r) > 0 && !picked.some((p) => p.realm === r));
    const realms = unseen.length ? unseen : PERSONA_REALMS.filter((r) => count(r) > 0);
    const most = Math.max(...realms.map(count));
    const fullest = realms.filter((r) => count(r) === most);
    const realm = fullest[Math.floor(random() * fullest.length)];
    const pool = rest.filter((p) => p.realm === realm);
    picked.push(pool[Math.floor(random() * pool.length)]);
  }
  return picked.map(({ name, world, lens }) => ({ name, world, lens }));
}

/** What demo mode reveals: the example personas first for the example brief, then the deck. */
export function demoWildcard(s: PlaySession, random?: () => number): { personas: PersonaDraft[] } | null {
  if (exampleCastPending(s)) return { personas: EXAMPLE_PERSONAS.map(({ name, world, lens }) => ({ name, world, lens })) };
  const personas = deckPersonas(s, random);
  return personas && { personas };
}

export function demoWildcardsLeft(s: PlaySession): number {
  return Math.floor(personasLeft(s).length / WILDCARD_SIZE) + (exampleCastPending(s) ? 1 : 0);
}

// ---------- checks on a reply (model or deck) ----------

/** Null when the hand is valid: exactly four cards, one of each kind, none repeating a card already dealt. */
export function checkHand(cards: CardDraft[], dealt: Pick<Provocation, "title" | "text">[]): string | null {
  if (cards.length !== HAND_SIZE) return `Return exactly ${HAND_SIZE} cards (you returned ${cards.length}).`;
  const missing = DEAL_KINDS.filter((k) => cards.filter((c) => c.kind === k).length !== 1);
  if (missing.length) return `Return exactly one card of each kind: ${DEAL_KINDS.join(", ")}. Wrong count for: ${missing.join(", ")}.`;
  if (cards.some((c) => !sameKey(c.title) || sameKey(c.text).length < 12)) return "Every card needs a short title and a text of one or two sentences.";
  const titles = cards.map((c) => sameKey(c.title));
  if (new Set(titles).size !== titles.length) return "Give every card its own title: two cards share one.";
  const oldTitles = new Set(dealt.map((c) => sameKey(c.title)));
  const oldTexts = new Set(dealt.map((c) => sameKey(c.text)));
  const repeat = cards.find((c) => oldTitles.has(sameKey(c.title)) || oldTexts.has(sameKey(c.text)));
  if (repeat) return `The card titled "${repeat.title}" repeats a card that was already dealt. Write a different card with a new title.`;
  return null;
}

/** Null when the draw is valid: exactly three personas, all different, none already dealt. */
export function checkPersonas(personas: PersonaDraft[], dealt: Pick<Persona, "name">[]): string | null {
  if (personas.length !== WILDCARD_SIZE) return `Return exactly ${WILDCARD_SIZE} personas (you returned ${personas.length}).`;
  if (personas.some((p) => !sameKey(p.name) || !sameKey(p.world) || sameKey(p.lens).length < 12)) return "Every persona needs a name, a world and a lens of one or two sentences.";
  const names = personas.map((p) => sameKey(p.name));
  if (new Set(names).size !== names.length) return "The three personas must be three different characters.";
  const old = new Set(dealt.map((p) => sameKey(p.name)));
  const repeat = personas.find((p) => old.has(sameKey(p.name)));
  if (repeat) return `"${repeat.name}" was already dealt. Invent a different character.`;
  return null;
}

/** Tidy a model's wording: one line, no wrapping quotes, and a length a card can hold. */
export function tidyText(text: string, max: number): string {
  const t = clean(text).replace(/^["“'‘]+|["”'’]+$/g, "");
  if (t.length <= max) return t;
  const head = t.slice(0, max);
  const stop = Math.max(head.lastIndexOf(". "), head.lastIndexOf("? "));
  return stop > max / 2 ? head.slice(0, stop + 1) : `${stripEnd(head.slice(0, head.lastIndexOf(" ")))}…`;
}

// ---------- reading the session for the screen ----------

/** The cards in the hands they were dealt in, oldest first. */
export function hands<T>(items: T[], size = HAND_SIZE): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
