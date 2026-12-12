// A fully populated sample session, for building and reviewing screens without running the journey.
// Everything here is synthetic: the novelty numbers and Shark scores are plausible placeholders,
// not measurements. Real sessions get theirs from the novelty and panel modules.
import { EXAMPLE_ANSWERS } from "../../../../config/tank/questions";
import { TANK_SHARKS } from "../../../../config/tank/sharks";
import { buildBrief } from "../brief";
import { makeIdea, type IdeaReply } from "../ideas";
import { calloutsFor } from "../panel";
import { LENS_IDS, PROVIDER_IDS, type GenRun, type Idea, type LensId, type NoveltyPoint, type PanelRank, type PanelSplit, type ProviderId, type SharkEvaluation, type TankSession } from "../types";
import { EXAMPLE_BASELINE, EXAMPLE_CARDS, EXAMPLE_PERSONAS, EXAMPLE_PLATFORM } from "./example";

/** Small deterministic random number from a string, 0..1. */
function seeded(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

const GROWN: { reply: IdeaReply; parents: string[]; op: Idea["op"]; driver: Idea["driver"]; provider: ProviderId; instruction: string; card?: number }[] = [
  {
    reply: {
      name: "School Doc Slip",
      pitch: "The Doc Slip taken to parent-teacher meetings: it keeps what the teacher asked the family to do, with dates.",
      description: "The same card-thin clip goes into the bag for a parent-teacher meeting or a school call. The language model now knows school words (spelling lists, consent forms, CCA, PSLE dates) and keeps only what the family has to do and by when. The card is in the app before the parent leaves the classroom, and the recording is wiped once it is saved. About S$129 plus S$9 a month, next to the Plaud NotePin, for the parent who is told three things at pick-up and remembers one.",
      materials: ["ABS and aluminium shell", "Two MEMS microphones and AI chip on a circuit board", "Magnet and clip", "Rechargeable battery"],
      length_mm: 86, width_mm: 54, height_mm: 5,
      form: "A thin card 86 x 54 x 5 with corner radius 6 and a 2 wall, a magnetic back plate, a record button of diameter 8, a status light window 4 across and a bag-strap clip 40 wide on the back.",
      change: "Taught it school meetings as well as the doctor's, and gave it a bag-strap clip, so it goes where the instructions are given.",
    },
    parents: ["Doc Slip"], op: "iterate", driver: "human", provider: "claude", instruction: "Make it work for school meetings too.",
  },
  {
    reply: {
      name: "Readback Slip",
      pitch: "A card-thin clip that repeats each instruction back aloud, like an order on a ship's bridge, and keeps only what a person confirmed.",
      description: "On a ship's bridge every order is said, repeated back and logged, so nothing is misheard. The slip does the same for a family at the doctor's: after each instruction a small speaker says it back in plain words ('Two tablets after breakfast, for five days, is that right?') and it keeps only what someone says yes to. A microphone pair and a speech model on the device do the work, and the recording is wiped once the card is saved. About S$149, next to the Plaud NotePin, for families who cannot afford a misheard dose.",
      materials: ["ABS and aluminium shell", "Two MEMS microphones, speaker and AI chip on a circuit board", "Magnet and clip", "Rechargeable battery"],
      length_mm: 86, width_mm: 54, height_mm: 7,
      form: "A thin card 86 x 54 x 7 with corner radius 6 and a 2 wall, a magnetic back plate, a record button of diameter 8, a speaker grille of eight slots along the top edge and a status light window 4 across.",
      change: "Took the ship's bridge literally: it now reads each instruction back and keeps only what a person confirmed, so a mishearing never reaches the card.",
    },
    parents: ["Doc Slip"], op: "iterate", driver: "rulebreak", provider: "glm", instruction: "Use it somewhere absurd", card: 2,
  },
  {
    reply: {
      name: "Holdfast Chime",
      pitch: "The promise tag with a small chime inside: it rings once, softly, when the person who promised walks past on the day it is due.",
      description: "A random twist asked it to make a sound. A tiny speaker now sits inside the tag. On the day a promise is due, a microphone and speech model on the device listen for the voice of the person who made it, and when they speak nearby it rings once, softly, and says the promise back. A kept promise is cleared by saying it is done. About S$79, next to a Tile tag, for the person who never feels a buzz in a bag.",
      materials: ["Silicone-coated ABS shell", "Microphone, speaker, vibration motor and AI chip on a circuit board", "Steel key ring", "Coin-size rechargeable battery"],
      length_mm: 55, width_mm: 35, height_mm: 14,
      form: "A rounded tag 55 x 35 x 14 with corner radius 10 and a 2 wall, a key-ring loop of diameter 12 at one end, a microphone hole of diameter 2, a speaker grille of diameter 12 and a squeeze plate 20 wide on the face.",
      change: "A random twist asked it to make a sound: the tag now chimes for the one person whose promise is due.",
    },
    parents: ["Holdfast"], op: "mutate", driver: "model", provider: "glm", instruction: "It must also make a sound.",
  },
  {
    reply: {
      name: "Holdline",
      pitch: "Instructions given to the helper in the morning become promises on the fridge panel, cleared when the helper says done in their own language.",
      description: "Combines the Stepline with the Holdfast. The parent says the day's jobs in English, and the panel turns each one into a promise for the helper, in Tagalog, Bahasa or Burmese, with a buzzing light that grows firmer as it falls due. The helper clears each job by saying it is done in their own language. On the way home the parent hears the day's jobs and replies in English. About S$149, next to Google Translate on a phone, for parents who leave instructions in a rush.",
      materials: ["ABS panel with magnet back", "Microphone, speaker and vibration motor", "E-ink strip and AI chip on a circuit board", "Rechargeable battery"],
      length_mm: 90, width_mm: 140, height_mm: 16,
      form: "A panel 90 x 140 x 16 with corner radius 8 and a 2 wall, an e-ink strip 70 x 90 on the front, a press plate of diameter 40 at the foot, a speaker grille near the top and a light bar 60 x 4 along one edge.",
      change: "Merged the translation of the Stepline with the due-time nudge of the Holdfast: the helper's jobs now live on the fridge in two languages.",
    },
    parents: ["Holdfast", "Stepline"], op: "merge", driver: "human", provider: "claude", instruction: "Blend the two into one object.",
  },
];

// A deliberate lean in the synthetic scores, so the sample call-outs tell three different stories:
// the Readback Slip is the boldest, the plain Doc Slip the easiest to build and sell, the chime the most even.
const LEAN: Record<string, Partial<Record<LensId, number>>> = {
  "Readback Slip": { desirability: 3, viability: 1, feasibility: -1 },
  "Doc Slip": { desirability: -1, viability: 1, feasibility: 3 },
  "Holdfast Chime": { viability: 1, feasibility: 1 },
};

// Where each scripted idea sits on the synthetic map: baseline ideas huddle, platform ideas spread.
const MAP: Record<string, [number, number, number]> = {
  // name: [x, y, novelty index]
  "AI Voice Note Recorder": [-0.52, -0.08, 14], "AI Family Calendar Display": [-0.38, 0.06, 27], "AI Home Assistant Speaker": [-0.44, -0.24, 19],
  "NoteMate AI Voice Recorder": [-0.56, -0.02, 11], "FamilyHub AI Calendar Display": [-0.4, -0.16, 22], "HomeMind AI Assistant Speaker": [-0.5, 0.04, 16],
  "AI Assistant Speaker": [-0.58, -0.1, 9], "AI Voice Recorder": [-0.34, -0.2, 12], "AI Translator Device": [-0.47, 0.1, 29],
  "Doc Slip": [0.42, 0.56, 86], "Switchyard": [0.7, -0.38, 81], "Quillo": [0.08, 0.82, 88],
  "Holdfast": [0.6, 0.12, 84], "Inklight": [0.22, -0.7, 74], "Talkspan": [-0.04, 0.44, 66],
  "Lockgate": [0.18, 0.2, 79], "Beadline": [-0.12, -0.5, 58], "Stepline": [-0.2, -0.34, 61],
  "School Doc Slip": [0.5, 0.42, 72], "Readback Slip": [0.78, 0.5, 95], "Holdfast Chime": [0.84, 0.02, 90], "Holdline": [0.32, 0.4, 77],
};

/** `now` is optional so prerendered pages (the /resources report) can pass a fixed date. */
export function fixtureSession(id: string, now: string = new Date().toISOString()): TankSession {
  const brief = buildBrief(EXAMPLE_ANSWERS);
  brief.provocation = EXAMPLE_CARDS[2];
  brief.persona = EXAMPLE_PERSONAS[2];

  const ideas: Idea[] = [];
  const runs: GenRun[] = [];
  let n = 0;
  for (const set of ["baseline", "platform"] as const) {
    for (const provider of PROVIDER_IDS) {
      const replies: IdeaReply[] = set === "baseline" ? EXAMPLE_BASELINE[provider] : EXAMPLE_PLATFORM[provider];
      const made = replies.map((reply) => makeIdea(reply, { id: `i_fx_${String(++n).padStart(2, "0")}`, set, op: "generate", driver: "model", provider, model: "demo", demo: true, created_at: now }));
      ideas.push(...made);
      runs.push({ provider, set, status: "ok", model: "demo", demo: true, started_at: now, finished_at: now, error: null, idea_ids: made.map((i) => i.id), analogy_domains: [], prompt_version: "1.0" });
    }
  }
  const byName = (name: string) => ideas.find((i) => i.name === name)!;
  for (const seed of ["Doc Slip", "Holdfast", "Stepline"]) Object.assign(byName(seed), { planted: true, seed: true });
  for (const g of GROWN) {
    ideas.push(
      makeIdea(g.reply, {
        id: `i_fx_${String(++n).padStart(2, "0")}`, set: "platform", op: g.op, driver: g.driver, provider: g.provider, model: "demo", demo: true,
        parents: g.parents.map((p) => byName(p).id), instruction: g.instruction, card: g.card !== undefined ? EXAMPLE_CARDS[g.card] : null, planted: true, created_at: now,
      }),
    );
  }
  for (const name of ["Doc Slip", "Readback Slip", "Holdfast Chime"]) byName(name).shortlisted = true;

  // ---- synthetic novelty ----
  const ranked = [...ideas].sort((a, b) => MAP[b.name][2] - MAP[a.name][2]);
  const points: Record<string, NoveltyPoint> = {};
  for (const i of ideas) {
    const [x, y, index] = MAP[i.name];
    points[i.id] = { x, y, index, dist: Math.round((0.06 + (index / 100) * 0.38) * 1000) / 1000, rarity: Math.round((0.08 + (index / 100) * 0.3) * 1000) / 1000, rank: ranked.indexOf(i) + 1, nearest_other_model: Math.round((0.05 + seeded(i.id) * 0.3) * 1000) / 1000 };
  }
  const stats = (list: Idea[], diversity: number) => (list.length ? { n: list.length, diversity, mean_dist: Math.round((list.reduce((t, i) => t + points[i.id].dist, 0) / list.length) * 1000) / 1000, mean_index: Math.round(list.reduce((t, i) => t + points[i.id].index, 0) / list.length) } : null);
  const base = ideas.filter((i) => i.set === "baseline");
  const plat = ideas.filter((i) => i.set === "platform" && i.op === "generate");
  const grown = ideas.filter((i) => i.op !== "generate");

  // ---- synthetic panel ----
  const control = byName("AI Assistant Speaker");
  const options = [...ideas.filter((i) => i.shortlisted), control];
  const evaluations: SharkEvaluation[] = [];
  for (const idea of options) {
    for (const shark of TANK_SHARKS) {
      const isControl = idea.id === control.id;
      const index = points[idea.id].index;
      const scores = Object.fromEntries(
        LENS_IDS.map((lens) => {
          const r = seeded(`${idea.id}:${shark.id}:${lens}`);
          let v = lens === "feasibility" ? (isControl ? 8 : 5) + Math.round(r * 2) : 5 + Math.round(r * 4);
          if (shark.contrarian) v -= isControl ? 3 : 1;
          if (shark.id === "bucks" && lens === "viability") v += isControl ? 1 : -1;
          v += LEAN[idea.name]?.[lens] ?? 0;
          return [lens, Math.max(1, Math.min(10, v))];
        }),
      ) as Record<LensId, number>;
      evaluations.push({
        shark_id: shark.id,
        idea_id: idea.id,
        scores,
        why: Object.fromEntries(LENS_IDS.map((lens) => [lens, `${shark.name}'s sample reasoning on ${lens.replace("_", " ")} for ${idea.name}.`])) as Record<LensId, string>,
        generic_penalty: shark.contrarian ? (isControl ? 8 : index > 80 ? 0 : 2) : 0,
        stance: scores.desirability + scores.viability + scores.feasibility >= 19 && !(shark.contrarian && isControl) ? "in" : "out",
        verdict: isControl && shark.contrarian ? "I have seen this speaker four hundred times this year. An assistant that remembers nothing about the family is not AI-native, and nothing here would make a shopper stop scrolling." : `${shark.name}'s sample verdict on ${idea.name}.`,
        question: `What would make a buyer choose ${idea.name} over the cheapest AI voice recorder on the page?`,
      });
    }
  }
  const round1 = (v: number) => Math.round(v * 10) / 10;
  const ranking: PanelRank[] = options
    .map((idea) => {
      const evs = evaluations.filter((e) => e.idea_id === idea.id);
      const lens = Object.fromEntries(LENS_IDS.map((l) => [l, round1(evs.reduce((t, e) => t + e.scores[l], 0) / evs.length)])) as Record<LensId, number>;
      const subtotal = round1(LENS_IDS.reduce((t, l) => t + lens[l], 0));
      const penalty = evs.reduce((t, e) => t + e.generic_penalty, 0);
      return { idea_id: idea.id, lens, subtotal, penalty, total: Math.max(0, round1(subtotal - penalty)), ins: evs.filter((e) => e.stance === "in").length, outs: evs.filter((e) => e.stance === "out").length };
    })
    .sort((a, b) => b.total - a.total);
  const splits: PanelSplit[] = [];
  for (const idea of options)
    for (const lens of LENS_IDS) {
      const evs = evaluations.filter((e) => e.idea_id === idea.id).sort((a, b) => a.scores[lens] - b.scores[lens]);
      const low = evs[0];
      const high = evs[evs.length - 1];
      if (high.scores[lens] - low.scores[lens] >= 3) splits.push({ idea_id: idea.id, lens, low: { shark_id: low.shark_id, score: low.scores[lens] }, high: { shark_id: high.shark_id, score: high.scores[lens] }, gap: high.scores[lens] - low.scores[lens] });
    }
  splits.sort((a, b) => b.gap - a.gap);

  return {
    id,
    kind: "tank",
    version: 1,
    created_at: now,
    updated_at: now,
    mode: "demo",
    example: true,
    answers: { ...EXAMPLE_ANSWERS },
    brief,
    play: { cards: EXAMPLE_CARDS, personas: EXAMPLE_PERSONAS, deals: 1, wildcards: 1 },
    runs,
    ideas,
    novelty: {
      engine: "sample (synthetic)",
      computed_at: now,
      n: ideas.length,
      points,
      sets: { baseline: stats(base, 0.118), platform: stats(plat, 0.412), tree: stats(grown, 0.356) },
      models: PROVIDER_IDS.map((provider, k) => ({ provider, baseline: stats(base.filter((i) => i.provider === provider), 0.1 + k * 0.012), platform: stats(plat.filter((i) => i.provider === provider), 0.44 - k * 0.07) })),
      disagreement: [
        { a: "claude", b: "glm", baseline: 0.041, platform: 0.318 },
        { a: "claude", b: "kimi", baseline: 0.057, platform: 0.287 },
        { a: "glm", b: "kimi", baseline: 0.049, platform: 0.243 },
      ],
      uplift: 3.49,
      baseline_radius: 0.094,
    },
    panel: { option_ids: options.map((i) => i.id), control_id: control.id, evaluations, ranking, splits, callouts: calloutsFor(ranking, { points }, control.id), lens_count: LENS_IDS.length, recommendation: { idea_id: ranking[0].idea_id, rationale: "Sample rationale: the top option keeps a clear lead on desirability, and the Sharks' doubts are about the cost of the printer and the AI chip, which can be tested with one supplier quote." }, provider: null, model: "demo", demo: true, created_at: now },
    winner: null,
    events: [{ at: now, type: "fixture_created" }],
    prompt_versions_used: {},
  };
}
