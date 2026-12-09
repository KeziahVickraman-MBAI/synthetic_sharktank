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
      name: "School Echo Card",
      pitch: "The Echo Card taken to parent-teacher meetings: it prints what the teacher asked the family to do, with dates.",
      description: "The same table puck goes into the bag for a parent-teacher meeting or a school call. The language model now knows school words (spelling lists, consent forms, CCA, PSLE dates) and keeps only what the family has to do and by when. The card comes out before the parent leaves the classroom. The recording is wiped once the card is printed.",
      materials: ["Polypropylene housing in two parts", "Microphone array and AI chip on a circuit board", "Thermal printer and paper roll", "Rechargeable battery"],
      length_mm: 90, width_mm: 90, height_mm: 48,
      form: "A disc of diameter 90 and height 48 with a 2.5 wall, a press plate of diameter 60 on top with a light ring around it, a card slot 58 x 3 in the side and a clip 40 wide on the back for a bag strap.",
      change: "Taught it school meetings as well as the doctor's, and gave it a bag clip, so it goes where the instructions are given.",
    },
    parents: ["Echo Card"], op: "iterate", driver: "human", provider: "claude", instruction: "Make it work for school meetings too.",
  },
  {
    reply: {
      name: "Read-Back Puck",
      pitch: "A table puck that repeats each instruction back aloud, like an order on a ship's bridge, and prints only what was confirmed.",
      description: "On a ship's bridge every order is said, repeated back and logged, so nothing is misheard. The puck does the same for a family at the doctor's or at the dinner table, so nothing said is lost or misheard: after each instruction it says it back in plain words ('Two tablets after breakfast, for five days, is that right?'). Only what someone confirms with a 'yes' goes on the printed card, so the card never carries what the AI misheard. Speech is turned into text on the device and the recording is wiped once the card is printed.",
      materials: ["Polypropylene housing in two parts", "Microphone array, speaker and AI chip on a circuit board", "Thermal printer and paper roll", "Rechargeable battery"],
      length_mm: 90, width_mm: 90, height_mm: 52,
      form: "A disc of diameter 90 and height 52 with a 2.5 wall, a press plate of diameter 60 on top with a light ring around it, a speaker grille of eight slots around the side and a card slot 58 x 3.",
      change: "Took the ship's bridge literally: it now reads each instruction back and prints only what a person confirmed, so a mishearing never reaches the card.",
    },
    parents: ["Echo Card"], op: "iterate", driver: "rulebreak", provider: "gpt", instruction: "Use it somewhere absurd", card: 2,
  },
  {
    reply: {
      name: "Promise Bell",
      pitch: "The promise knot with a small bell inside: it rings once, softly, when the person who promised walks past on the day it is due.",
      description: "A random twist asked it to make a sound. A small striker now sits inside the knot. On the day a promise is due, a speech model on the device listens for the voice of the person who made it, and when they speak nearby it rings once, softly, and says the promise back. A kept promise is cleared by saying it is done. Promises in a busy family stop being forgotten, nobody is nagged by a phone, and nobody else in the room is told whose promise it was.",
      materials: ["Silicone knot over an ABS core", "Microphone and AI chip on a circuit board", "Brass bell and solenoid striker", "Magnet and rechargeable battery"],
      length_mm: 70, width_mm: 70, height_mm: 46,
      form: "A rounded knot shape inside a disc of diameter 70 and height 46 with a 2.5 wall, a bell chamber of diameter 30 in the centre, a light ring of diameter 60 around the face and a magnet pocket of diameter 30 in the back.",
      change: "A random twist asked it to make a sound: the knot now rings a bell for the one person whose promise is due.",
    },
    parents: ["Promise Knot"], op: "mutate", driver: "model", provider: "gpt", instruction: "It must also make a sound.",
  },
  {
    reply: {
      name: "Relay Knot",
      pitch: "Instructions given to the helper in the morning become promises on the fridge knot, cleared when the helper says done in their own language.",
      description: "Combines the Kitchen Relay with the Promise Knot. The parent says the day's jobs in English, and the AI ties each one to the knot as a promise for the helper, in Tagalog, Bahasa or Burmese. The helper hears each job in their own language and clears it by saying it is done, in that language. On the way home the parent sees a green knot or hears the one job still open, in English.",
      materials: ["Silicone knot over an ABS core", "Microphone, speaker and AI chip on a circuit board", "LED light ring", "Magnet and rechargeable battery"],
      length_mm: 70, width_mm: 70, height_mm: 40,
      form: "A rounded knot shape inside a disc of diameter 70 and height 40 with a 2.5 wall, a light ring of diameter 60 around the face, a speaker grille of six slots and a magnet pocket of diameter 30 in the back.",
      change: "Merged the translation of the Kitchen Relay with the knot of the Promise Knot: the helper's jobs now live on the fridge in two languages.",
    },
    parents: ["Promise Knot", "Kitchen Relay"], op: "merge", driver: "human", provider: "claude", instruction: "Blend the two into one object.",
  },
];

// A deliberate lean in the synthetic scores, so the sample call-outs tell three different stories:
// the read-back puck is the boldest, the plain Echo Card the easiest to build and sell, the bell the most even.
const LEAN: Record<string, Partial<Record<LensId, number>>> = {
  "Read-Back Puck": { desirability: 3, viability: 1, feasibility: -1 },
  "Echo Card": { desirability: -1, viability: 1, feasibility: 3 },
  "Promise Bell": { viability: 1, feasibility: 1 },
};

// Where each scripted idea sits on the synthetic map: baseline ideas huddle, platform ideas spread.
const MAP: Record<string, [number, number, number]> = {
  // name: [x, y, novelty index]
  "AI Voice Note Recorder": [-0.52, -0.08, 14], "AI Family Calendar Display": [-0.38, 0.06, 27], "AI Home Assistant Speaker": [-0.44, -0.24, 19],
  "NoteMate AI Voice Recorder": [-0.56, -0.02, 11], "FamilyHub AI Calendar Display": [-0.4, -0.16, 22], "HomeMind AI Assistant Speaker": [-0.5, 0.04, 16],
  "AI Assistant Speaker": [-0.58, -0.1, 9], "AI Voice Recorder": [-0.34, -0.2, 12], "AI Translator Device": [-0.47, 0.1, 29],
  "Echo Card": [0.42, 0.56, 86], "Turntable Planner": [0.7, -0.38, 81], "Wonder Jar": [0.08, 0.82, 88],
  "Promise Knot": [0.6, 0.12, 84], "Story Loom": [0.22, -0.7, 74], "Dialect Bridge": [-0.04, 0.44, 66],
  "Handover Bowl": [0.18, 0.2, 79], "Chore Abacus": [-0.12, -0.5, 58], "Kitchen Relay": [-0.2, -0.34, 61],
  "School Echo Card": [0.5, 0.42, 72], "Read-Back Puck": [0.78, 0.5, 95], "Promise Bell": [0.84, 0.02, 90], "Relay Knot": [0.32, 0.4, 77],
};

export function fixtureSession(id: string): TankSession {
  const now = new Date().toISOString();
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
  for (const seed of ["Echo Card", "Promise Knot", "Kitchen Relay"]) Object.assign(byName(seed), { planted: true, seed: true });
  for (const g of GROWN) {
    ideas.push(
      makeIdea(g.reply, {
        id: `i_fx_${String(++n).padStart(2, "0")}`, set: "platform", op: g.op, driver: g.driver, provider: g.provider, model: "demo", demo: true,
        parents: g.parents.map((p) => byName(p).id), instruction: g.instruction, card: g.card !== undefined ? EXAMPLE_CARDS[g.card] : null, planted: true, created_at: now,
      }),
    );
  }
  for (const name of ["Echo Card", "Read-Back Puck", "Promise Bell"]) byName(name).shortlisted = true;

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
        { a: "claude", b: "gpt", baseline: 0.041, platform: 0.318 },
        { a: "claude", b: "open", baseline: 0.057, platform: 0.287 },
        { a: "gpt", b: "open", baseline: 0.049, platform: 0.243 },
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
