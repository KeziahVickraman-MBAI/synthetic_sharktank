// A fully populated sample session, for building and reviewing screens without running the journey.
// Everything here is synthetic: the novelty numbers and Shark scores are plausible placeholders,
// not measurements. Real sessions get theirs from the novelty and panel modules.
import { EXAMPLE_ANSWERS } from "../../../../config/tank/questions";
import { TANK_SHARKS } from "../../../../config/tank/sharks";
import { buildBrief } from "../brief";
import { makeIdea, type IdeaReply } from "../ideas";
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
      name: "Twin Keel Planter",
      pitch: "Two herbs on one rocking keel: it leans towards whichever side is thirstier.",
      description: "A long round-bottomed trough holds two herbs side by side, each with its own water chamber. The trough leans towards the drier side, so one glance says which herb needs water. Watering both sets it level again.",
      materials: ["Weighted polypropylene", "Steel ballast strip", "Silicone base ring"],
      length_mm: 240, width_mm: 120, height_mm: 115,
      form: "A half-cylinder trough 240 long with radius 60 and a 3 mm wall, two water chambers of diameter 40 at the ends, and a ballast slot 200 x 20 x 10 along the keel.",
      change: "Stretched the single pot into a trough for two herbs, so the lean now compares two plants.",
    },
    parents: ["Tilt Keel Pot"], op: "iterate", driver: "human", provider: "claude", instruction: "Make it work for two herbs side by side.",
  },
  {
    reply: {
      name: "Gimbal Herb Cradle",
      pitch: "A herb pot hung in a ring so it always stays level, however the boat or the sill moves.",
      description: "The pot hangs on two pivots inside a ring that clamps to a rail or sill edge, like a ship's compass. It stays upright when knocked, and a pointer on the ring shows the lean of the pot as it dries out.",
      materials: ["Polypropylene pot", "Glass-filled nylon ring", "Stainless pivot pins"],
      length_mm: 160, width_mm: 150, height_mm: 130,
      form: "A ring of outer diameter 150 and section 10 x 12, a pot of top diameter 110 and height 110 hung on two 6 mm pivots, and a clamp block 40 x 30 x 25.",
      change: "Took the boat deck literally: the pot now hangs in a gimbal and cannot be knocked over.",
    },
    parents: ["Tilt Keel Pot"], op: "iterate", driver: "rulebreak", provider: "gpt", instruction: "Use it somewhere absurd", card: 2,
  },
  {
    reply: {
      name: "Chime Pods",
      pitch: "Window pods that tap the glass like a soft wind chime when their soil dries out.",
      description: "Each pod hangs from its suction cup on a short arm. A dry pod is lighter and swings free, so a small bead taps the glass in any draught. A watered pod is heavy and hangs still. You hear thirst before you see it.",
      materials: ["Polypropylene dome", "Silicone suction cup", "Glass bead striker"],
      length_mm: 110, width_mm: 70, height_mm: 130,
      form: "A half-dome of diameter 110 with a 2.5 wall on a hanging arm 30 long, a suction cup of diameter 50, and a striker bead of diameter 10 on a 25 mm stem.",
      change: "A random twist asked it to make a sound: the dry pod now chimes against the glass.",
    },
    parents: ["Barnacle Pods"], op: "mutate", driver: "model", provider: "gpt", instruction: "It must also make a sound.",
  },
  {
    reply: {
      name: "Signal Keel",
      pitch: "A leaning pot with a signal arm: the lean says 'soon', the raised arm says 'now'.",
      description: "Combines the rocking keel with the mechanical signal. As the water drops the pot begins to lean, and at the last quarter a float lifts a small arm to horizontal. Two stages of warning, both readable from across the room.",
      materials: ["Weighted polypropylene", "Hollow float", "Pivoting arm", "Steel ballast disc"],
      length_mm: 130, width_mm: 120, height_mm: 150,
      form: "A sphere-bottomed bowl of diameter 120 and height 115 with a 3 mm wall, a float tube of diameter 22 at one side, and an arm 55 long on a post 150 tall.",
      change: "Merged the lean of the Tilt Keel Pot with the arm of the Semaphore Pot for a two-stage signal.",
    },
    parents: ["Tilt Keel Pot", "Semaphore Pot"], op: "merge", driver: "human", provider: "claude", instruction: "Blend the two warnings into one object.",
  },
];

// Where each scripted idea sits on the synthetic map: baseline ideas huddle, platform ideas spread.
const MAP: Record<string, [number, number, number]> = {
  // name: [x, y, novelty index]
  "SillGrow Self-Watering Pot": [-0.52, -0.08, 14], "HerbStack Trio": [-0.38, 0.06, 27], "DripGuard Herb Tray": [-0.44, -0.24, 24],
  "AquaWick Herb Planter": [-0.56, -0.02, 11], "Windowsill Herb Garden Kit": [-0.4, -0.16, 22], "EasyHerb Reservoir Pot": [-0.5, 0.04, 16],
  "Self-Watering Herb Pot": [-0.58, -0.1, 9], "3-in-1 Herb Planter Box": [-0.34, -0.2, 29], "Herb Keeper with Water Gauge": [-0.47, 0.1, 18],
  "Tilt Keel Pot": [0.42, 0.56, 88], "Rain Chain Tower": [0.7, -0.38, 93], "Sundial Saucer": [0.08, 0.82, 81],
  "Barnacle Pods": [0.6, 0.12, 76], "Herb Abacus": [0.22, -0.7, 84], "Sun Sail Pot": [-0.04, 0.44, 63],
  "Semaphore Pot": [0.18, 0.2, 58], "Origami Sleeve": [-0.12, -0.5, 52], "Honeycomb Sill": [-0.2, -0.34, 38],
  "Twin Keel Planter": [0.5, 0.42, 79], "Gimbal Herb Cradle": [0.78, 0.5, 96], "Chime Pods": [0.84, 0.02, 90], "Signal Keel": [0.32, 0.4, 72],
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
  for (const seed of ["Tilt Keel Pot", "Barnacle Pods", "Semaphore Pot"]) Object.assign(byName(seed), { planted: true, seed: true });
  for (const g of GROWN) {
    ideas.push(
      makeIdea(g.reply, {
        id: `i_fx_${String(++n).padStart(2, "0")}`, set: "platform", op: g.op, driver: g.driver, provider: g.provider, model: "demo", demo: true,
        parents: g.parents.map((p) => byName(p).id), instruction: g.instruction, card: g.card !== undefined ? EXAMPLE_CARDS[g.card] : null, planted: true, created_at: now,
      }),
    );
  }
  for (const name of ["Tilt Keel Pot", "Gimbal Herb Cradle", "Chime Pods"]) byName(name).shortlisted = true;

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
  const control = byName("Self-Watering Herb Pot");
  const options = [...ideas.filter((i) => i.shortlisted), control];
  const evaluations: SharkEvaluation[] = [];
  for (const idea of options) {
    for (const shark of TANK_SHARKS) {
      const isControl = idea.id === control.id;
      const index = points[idea.id].index;
      const scores = Object.fromEntries(
        LENS_IDS.map((lens) => {
          const r = seeded(`${idea.id}:${shark.id}:${lens}`);
          let v = lens === "novelty" ? 2 + Math.round((index / 100) * 7) : lens === "feasibility" ? (isControl ? 8 : 5) + Math.round(r * 2) : 5 + Math.round(r * 4);
          if (shark.contrarian) v -= isControl ? 3 : lens === "novelty" ? 0 : 1;
          if (shark.id === "bucks" && lens === "viability") v += isControl ? 1 : -1;
          return [lens, Math.max(1, Math.min(10, v))];
        }),
      ) as Record<LensId, number>;
      evaluations.push({
        shark_id: shark.id,
        idea_id: idea.id,
        scores,
        why: Object.fromEntries(LENS_IDS.map((lens) => [lens, `${shark.name}'s sample reasoning on ${lens.replace("_", " ")} for ${idea.name}.`])) as Record<LensId, string>,
        drucker_source: isControl ? "none" : index > 85 ? "incongruity" : "process_need",
        boden_level: isControl ? "derivative" : index > 85 ? "transformational" : index > 70 ? "exploratory" : "combinational",
        generic_penalty: shark.contrarian ? (isControl ? 8 : index > 80 ? 0 : 2) : 0,
        stance: scores.desirability + scores.viability + scores.feasibility >= 19 && !(shark.contrarian && isControl) ? "in" : "out",
        verdict: isControl && shark.contrarian ? "I have seen this pot four hundred times this year. Nothing here would make a shopper stop scrolling." : `${shark.name}'s sample verdict on ${idea.name}.`,
        question: `What would make a buyer choose ${idea.name} over the cheapest pot on the page?`,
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
    panel: { option_ids: options.map((i) => i.id), control_id: control.id, evaluations, ranking, splits, recommendation: { idea_id: ranking[0].idea_id, rationale: "Sample rationale: the top option keeps a clear lead on novelty and desirability, and the Sharks' doubts are about cost, which can be tested with one supplier quote." }, provider: null, model: "demo", demo: true, created_at: now },
    winner: null,
    events: [{ at: now, type: "fixture_created" }],
    prompt_versions_used: {},
  };
}
