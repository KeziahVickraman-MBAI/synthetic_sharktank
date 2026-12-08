// The journey: stages, what unlocks each one, and what "done" means. Pure functions,
// safe to import from server code, browser code and tests.
import { baselineIdeas, grownIdeas, platformIdeas, shortlist, type TankSession } from "./types";

export const STAGES = [
  { id: "brief", n: "1", title: "Brief", verb: "Frame the problem", principle: "A structured brief keeps every model working on the same problem." },
  { id: "play", n: "2", title: "Play", verb: "Break a rule on purpose", principle: "Play, after March's Technology of Foolishness: act a little foolishly to find goals you did not know you had." },
  { id: "generate", n: "3", title: "Generate", verb: "Three models, two sets", principle: "Regression to the mean: asked plainly, every model drifts to the same common answer. The platform set is pushed away from it." },
  { id: "tree", n: "3b", title: "Idea Tree", verb: "Grow, branch and merge", principle: "Human and AI take turns, and every branch shows who drove it." },
  { id: "map", n: "4", title: "Divergence", verb: "Measure the distance", principle: "Novelty is measured, not claimed: how far each idea sits from the centre of the baseline ideas." },
  { id: "studio", n: "5", title: "Prototype", verb: "Make it printable", principle: "An idea you can hold is harder to fool yourself about." },
  { id: "sharks", n: "6", title: "Sharks", verb: "Face the panel", principle: "Named frameworks, visible disagreement, and a Contrarian whose job is to punish the generic." },
  { id: "report", n: "7", title: "Report", verb: "Take the evidence", principle: "The winning concept, the evidence of distance, and a skill another agent can repeat." },
] as const;

export type StageId = (typeof STAGES)[number]["id"];
export type StageState = "locked" | "open" | "done";
export const STAGE_IDS = STAGES.map((s) => s.id) as StageId[];
export const stageInfo = (id: StageId) => STAGES.find((s) => s.id === id)!;
export const isStageId = (v: string): v is StageId => (STAGE_IDS as string[]).includes(v);

const runsSettled = (s: TankSession) => s.runs.length > 0 && s.runs.every((r) => r.status !== "pending");
const hasBothSets = (s: TankSession) => baselineIdeas(s).length > 0 && platformIdeas(s).length > 0;

/** Why a stage is locked, in words for the user; null when it is open. */
export function lockReason(id: StageId, s: TankSession): string | null {
  switch (id) {
    case "brief":
      return null;
    case "play":
      return s.brief ? null : "Confirm your brief first.";
    case "generate":
      return !s.brief ? "Confirm your brief first." : s.brief.provocation ? null : "Pick or write one rule-break card in Play first.";
    case "tree":
      return platformIdeas(s).length > 0 ? null : "Generate ideas first.";
    case "map":
    case "studio":
      return s.ideas.length > 0 ? null : "Generate ideas first.";
    case "sharks":
      return shortlist(s).length > 0 ? null : "Shortlist at least one idea first.";
    case "report":
      return s.panel ? null : "Let the Sharks judge your shortlist first.";
  }
}

function isDone(id: StageId, s: TankSession): boolean {
  switch (id) {
    case "brief":
      return !!s.brief;
    case "play":
      return !!s.brief?.provocation;
    case "generate":
      return runsSettled(s) && hasBothSets(s);
    case "tree":
      return grownIdeas(s).length > 0 || shortlist(s).length > 0;
    case "map":
      return !!s.novelty && hasBothSets(s);
    case "studio":
      return shortlist(s).some((i) => i.model3d?.report?.printable);
    case "sharks":
      return !!s.panel;
    case "report":
      return !!s.winner;
  }
}

export function stageStates(s: TankSession): Record<StageId, StageState> {
  return Object.fromEntries(STAGE_IDS.map((id) => [id, lockReason(id, s) ? "locked" : isDone(id, s) ? "done" : "open"])) as Record<StageId, StageState>;
}

/** The stage to send someone to: the first one that is open but not done (or the last one). */
export function nextStage(s: TankSession): StageId {
  const states = stageStates(s);
  return STAGE_IDS.find((id) => states[id] === "open") ?? "report";
}

/** The stage after `id` in the journey, or null at the end. */
export const stageAfter = (id: StageId): StageId | null => STAGE_IDS[STAGE_IDS.indexOf(id) + 1] ?? null;
export const stagePath = (sessionId: string, id: StageId) => `/tank/${sessionId}/${id}`;
