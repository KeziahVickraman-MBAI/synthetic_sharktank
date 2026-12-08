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
      name: "Twin Keel Coasters",
      pitch: "Two weighing coasters, one for the kettle and one for the rice cooker, that compare notes before deciding what kind of day it was.",
      description: "A second, smaller coaster goes under the rice cooker and talks to the first over a short-range radio. The model now learns two rhythms and how they fit together: tea before rice, rice before the evening cup. One missed sign is ignored. Both missed is the line that says the day was not normal.",
      materials: ["Polypropylene housings", "Two load cells and circuit boards", "Silicone top mats"],
      length_mm: 310, width_mm: 160, height_mm: 24,
      form: "Two discs with a 3 wall, one of diameter 160 and one of diameter 140, each 24 tall with a load cell seat 80 x 13 x 13 in the centre and a floating top plate 4 thick.",
      change: "Added a second coaster under the rice cooker, so the model compares two routines and one missed sign no longer counts.",
    },
    parents: ["Kettle Keel"], op: "iterate", driver: "human", provider: "claude", instruction: "Make it work for two appliances side by side.",
  },
  {
    reply: {
      name: "Dusk Ping Coaster",
      pitch: "A kettle coaster that stays silent all day and sends a single short ping at dusk, even when the home network has been down for a week.",
      description: "In a polar hut the radio works for five minutes a day, so the coaster is built to need almost nothing. It keeps thirty days of weight readings on the device, scores each day itself and sends one message of a few bytes at dusk over a long-range, low-power radio to a small receiver the adult child plugs in at home. It needs no Wi-Fi password, no router and no account. Back in the flat, that means it keeps working through every outage and router change that quietly stops other devices.",
      materials: ["Polypropylene housing in two parts", "Load cell and circuit board", "Long-range radio module", "Plug-in receiver"],
      length_mm: 160, width_mm: 160, height_mm: 28,
      form: "A disc of diameter 160 and height 28 with a 3 wall, a load cell seat 80 x 13 x 13 in the centre, a floating top plate of diameter 150 and a raised aerial rib 60 long and 6 wide along the back edge. The receiver is a plug block 50 x 50 x 30.",
      change: "Took the polar hut literally: it now stores a month on the device and sends one short radio ping at dusk, with no Wi-Fi at all.",
    },
    parents: ["Kettle Keel"], op: "iterate", driver: "rulebreak", provider: "gpt", instruction: "Use it somewhere absurd", card: 2,
  },
  {
    reply: {
      name: "Knock Clip",
      pitch: "A pipe clip that knocks twice on the pipe when the day has been too quiet, and takes a short run of the tap as the answer.",
      description: "A tiny striker is added beside the accelerometer. When the model scores the day as unusually quiet, the clip knocks twice on the pipe, loud enough to hear in the kitchen. Running any tap for two seconds is the reply, and the same sensor that learnt the day hears it. An answered knock sends nothing. An unanswered one changes the evening line to the adult child. The parent is asked before the family is told.",
      materials: ["Glass-filled nylon clip", "Accelerometer and circuit board", "Solenoid striker", "Silicone pipe pad"],
      length_mm: 75, width_mm: 45, height_mm: 44,
      form: "A C-shaped clip 75 x 45 x 44 with a pipe channel of diameter 22 and a sprung jaw 3 thick, an electronics pod 40 x 30 x 16 on its back, and a striker barrel of diameter 12 and length 24 beside the pod.",
      change: "A random twist asked it to make a sound: the clip now knocks on the pipe and listens for a tap as the reply.",
    },
    parents: ["Pipe Thread Clip"], op: "mutate", driver: "model", provider: "gpt", instruction: "It must also make a sound.",
  },
  {
    reply: {
      name: "Kettle Signal",
      pitch: "A signal post that is driven by the parent's kettle: the first cup of the day raises the arm.",
      description: "Combines the weighing coaster with the signal post. The coaster's model still learns the rhythm of the kettle, and the post in the adult child's home shows the result. The arm rises with the first boil of the morning and stays up while the day's cups follow their usual pattern. It falls to level if the first cup is late. One everyday object in one home moves one arm in another.",
      materials: ["Polypropylene coaster housing", "Load cell and circuit board", "ABS post and base", "Pivoting signal arm", "Small motor"],
      length_mm: 90, width_mm: 70, height_mm: 160,
      form: "A base 90 x 70 x 22 with a 2.5 wall and corner radius 8, a post 14 square and 160 tall, and a signal arm 60 long on a pivot near the top. The coaster is a disc of diameter 160 and height 24.",
      change: "Merged the weight reading of the Kettle Keel with the arm of the Day Signal Post: the kettle now moves the signal.",
    },
    parents: ["Kettle Keel", "Day Signal Post"], op: "merge", driver: "human", provider: "claude", instruction: "Blend the two warnings into one object.",
  },
];

// Where each scripted idea sits on the synthetic map: baseline ideas huddle, platform ideas spread.
const MAP: Record<string, [number, number, number]> = {
  // name: [x, y, novelty index]
  "CareNest Check-In Speaker": [-0.52, -0.08, 14], "HomeSense Motion Hub": [-0.38, 0.06, 27], "PillPal Smart Dispenser": [-0.44, -0.24, 24],
  "CareVoice Smart Check-In Speaker": [-0.56, -0.02, 11], "SafeHome Motion Sensor Kit": [-0.4, -0.16, 22], "MediMind Pill Reminder": [-0.5, 0.04, 16],
  "Smart Check-In Speaker": [-0.58, -0.1, 9], "Smart Motion Sensor Hub": [-0.34, -0.2, 29], "Fall Alert Puck": [-0.47, 0.1, 18],
  "Kettle Keel": [0.42, 0.56, 88], "Routine Music Box": [0.7, -0.38, 93], "Curtain Sundial": [0.08, 0.82, 81],
  "Pipe Thread Clip": [0.6, 0.12, 76], "Day Abacus": [0.22, -0.7, 84], "Shower Pinecone": [-0.04, 0.44, 63],
  "Day Signal Post": [0.18, 0.2, 58], "Two-Touch Fridge Tag": [-0.12, -0.5, 52], "Hall Weather Glass": [-0.2, -0.34, 38],
  "Twin Keel Coasters": [0.5, 0.42, 79], "Dusk Ping Coaster": [0.78, 0.5, 96], "Knock Clip": [0.84, 0.02, 90], "Kettle Signal": [0.32, 0.4, 72],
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
  for (const seed of ["Kettle Keel", "Pipe Thread Clip", "Day Signal Post"]) Object.assign(byName(seed), { planted: true, seed: true });
  for (const g of GROWN) {
    ideas.push(
      makeIdea(g.reply, {
        id: `i_fx_${String(++n).padStart(2, "0")}`, set: "platform", op: g.op, driver: g.driver, provider: g.provider, model: "demo", demo: true,
        parents: g.parents.map((p) => byName(p).id), instruction: g.instruction, card: g.card !== undefined ? EXAMPLE_CARDS[g.card] : null, planted: true, created_at: now,
      }),
    );
  }
  for (const name of ["Kettle Keel", "Dusk Ping Coaster", "Knock Clip"]) byName(name).shortlisted = true;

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
  const control = byName("Smart Check-In Speaker");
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
        verdict: isControl && shark.contrarian ? "I have seen this speaker four hundred times this year. Nothing here would make a shopper stop scrolling." : `${shark.name}'s sample verdict on ${idea.name}.`,
        question: `What would make a buyer choose ${idea.name} over the cheapest smart speaker on the page?`,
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
    panel: { option_ids: options.map((i) => i.id), control_id: control.id, evaluations, ranking, splits, callouts: calloutsFor(ranking, { points }, control.id), lens_count: LENS_IDS.length, recommendation: { idea_id: ranking[0].idea_id, rationale: "Sample rationale: the top option keeps a clear lead on desirability, and the Sharks' doubts are about cost, which can be tested with one supplier quote." }, provider: null, model: "demo", demo: true, created_at: now },
    winner: null,
    events: [{ at: now, type: "fixture_created" }],
    prompt_versions_used: {},
  };
}
