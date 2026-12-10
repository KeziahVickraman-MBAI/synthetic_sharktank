// The journey: stages, what unlocks each one, and what "done" means. Pure functions,
// safe to import from server code, browser code and tests.
import { baselineIdeas, grownIdeas, platformIdeas, shortlist, type TankSession } from "./types";

/**
 * The six stages of the journey, in order. The route segment is the stage id. Each stage's header
 * (StageHeader) shows `task` (one instruction sentence) and `label` (the course concept, a few
 * words); "Why this step?" opens `concept`, `about` and `principle`, the fuller explanation.
 */
export const STAGES = [
  {
    id: "brief",
    label: "Problem framing",
    n: "1",
    title: "Brief",
    verb: "Frame the problem",
    task: "Answer five short questions. They become one structured brief.",
    concept: "Problem framing: one brief, so every model answers the same question.",
    about: "Every model is given exactly the same brief, so any difference in their ideas comes from the models, not from the wording.",
    principle: "A structured brief keeps every model working on the same problem.",
  },
  {
    id: "play",
    label: "Provocation",
    n: "2",
    title: "Explore",
    verb: "Explore a what-if",
    task: "Pick one playful what-if before any idea is made.",
    concept: "Provocation: a playful what-if, chosen first, pulls ideas away from the average.",
    about: "Every idea will be pushed through the what-if you pick, which is what moves them away from the average answer.",
    principle: "Sensible questions get average answers. One playful what-if, chosen before any idea is made, opens directions you would not have asked for.",
  },
  {
    id: "generate",
    label: "Regression to the mean",
    n: "3",
    title: "Ideas",
    verb: "See the ideas",
    task: "Select an idea to read it, keep it or improve it. Keep up to four.",
    concept: "Regression to the mean: ideas are pushed away from the obvious answer, and the distance is measured.",
    about: "Ideas are grouped by industry: the kind of AI-native device each one is, like an AI note-taker or an AI translator. Each industry also shows the obvious answer, in grey, so you can see how far your ideas have moved.",
    principle: "Asked plainly, every AI gives the same obvious answer. Your ideas are pushed away from it, and the distance is measured.",
  },
  {
    id: "studio",
    label: "Prototyping and iteration",
    n: "4",
    title: "Prototype",
    verb: "Make it printable",
    task: "Click each kept design to score it, rework its weakest point into a new version, then print it next to the obvious answer.",
    concept: "Prototyping and iteration: an idea you can hold, score and rework is harder to fool yourself about.",
    about: "Each idea you kept becomes a solid you can turn, resize and print. The obvious answer is printed next to it, at the same scale.",
    principle: "An idea you can hold is harder to fool yourself about.",
  },
  {
    id: "sharks",
    label: "Evaluation frameworks",
    n: "5",
    title: "Sharks",
    verb: "Face the panel",
    task: "Let four Sharks judge the ideas you kept, rework them with the feedback and judge again, then crown one.",
    concept: "Evaluation frameworks: three lenses, open disagreement and a Contrarian against the generic.",
    about: "Each Shark scores every idea on desirability, viability and feasibility. The ranking is worked out from their scores, and you see where they disagree.",
    principle: "Three lenses (desirability, viability, feasibility), visible disagreement, and a Contrarian whose job is to punish the generic.",
  },
  {
    id: "report",
    label: "Convergence",
    n: "6",
    title: "Plan",
    verb: "Take the plan",
    task: "Read the launch plan for the winning idea, then take the files with you.",
    concept: "Convergence: one concept, its evidence, and a process another agent can repeat.",
    about: "The plan turns the winning idea into eight weeks of work with a pass or fail gate after each phase. The full report keeps the scores and the evidence of distance.",
    principle: "The winning concept, the evidence of distance, and a skill another agent can repeat.",
  },
] as const;

/** Screens from the earlier, longer journey. Their routes still open, but nothing links to them. */
export const RETIRED_STAGES = [
  { id: "tree", label: "Iteration", n: "–", title: "Idea Tree", verb: "Grow, branch and merge", task: "", concept: "", about: "", principle: "Human and AI take turns, and every branch shows who drove it." },
  { id: "map", label: "Divergence", n: "–", title: "Divergence", verb: "Measure the distance", task: "", concept: "", about: "", principle: "Novelty is measured, not claimed: how far each idea sits from the centre of the obvious answers." },
] as const;

export type StageId = (typeof STAGES)[number]["id"] | (typeof RETIRED_STAGES)[number]["id"];
export type StageState = "locked" | "open" | "done";
/** The journey's stage ids, in order (the retired screens are not in it). */
export const STAGE_IDS = STAGES.map((s) => s.id) as StageId[];
const ALL_STAGES = [...STAGES, ...RETIRED_STAGES];
export const stageInfo = (id: StageId) => ALL_STAGES.find((s) => s.id === id)!;
export const isStageId = (v: string): v is StageId => ALL_STAGES.some((s) => s.id === v);

const KEEP_FIRST = "Keep at least one idea first.";

/** Why a stage is locked, in words for the user; null when it is open. */
export function lockReason(id: StageId, s: TankSession): string | null {
  switch (id) {
    case "brief":
      return null;
    case "play":
      return s.brief ? null : "Confirm your brief first.";
    case "generate":
      return !s.brief ? "Confirm your brief first." : s.brief.provocation ? null : "Pick one what-if card in Explore first.";
    case "studio":
    case "sharks":
      return shortlist(s).length > 0 ? null : KEEP_FIRST;
    case "report":
      return s.panel ? null : "Let the Sharks judge your kept ideas first.";
    case "tree":
      return platformIdeas(s).length > 0 ? null : "Make some ideas first.";
    case "map":
      return s.ideas.length > 0 ? null : "Make some ideas first.";
  }
}

function isDone(id: StageId, s: TankSession): boolean {
  switch (id) {
    case "brief":
      return !!s.brief;
    case "play":
      return !!s.brief?.provocation;
    case "generate":
      return shortlist(s).length > 0;
    case "studio":
      return shortlist(s).some((i) => i.model3d?.report?.printable);
    case "sharks":
      return !!s.panel;
    case "report":
      return !!s.winner;
    case "tree":
      return grownIdeas(s).length > 0;
    case "map":
      return !!s.novelty && baselineIdeas(s).length > 0 && platformIdeas(s).length > 0;
  }
}

export function stageStates(s: TankSession): Record<StageId, StageState> {
  return Object.fromEntries(ALL_STAGES.map(({ id }) => [id, lockReason(id, s) ? "locked" : isDone(id, s) ? "done" : "open"])) as Record<StageId, StageState>;
}

/** The stage to send someone to: the first one that is open but not done (or the last one). */
export function nextStage(s: TankSession): StageId {
  const states = stageStates(s);
  return STAGE_IDS.find((id) => states[id] === "open") ?? "report";
}

/** The stage after `id` in the journey, or null at the end (and for a retired screen). */
export const stageAfter = (id: StageId): StageId | null => (STAGE_IDS.includes(id) ? (STAGE_IDS[STAGE_IDS.indexOf(id) + 1] ?? null) : null);
export const stagePath = (sessionId: string, id: StageId) => `/tank/${sessionId}/${id}`;
/** A stage with one idea already selected (Prototype reads `?idea=`), so a user does not have to find it again. */
export const ideaPath = (sessionId: string, id: StageId, ideaId: string) => `${stagePath(sessionId, id)}?idea=${encodeURIComponent(ideaId)}`;
