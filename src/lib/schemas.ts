// Data shapes for the whole app. The "...Output" schemas are what we ask the
// model to return (sent to the API as JSON Schema, then re-checked with zod).
// The SAME shapes are filled by the Wizard-of-Oz operator, so user screens
// never know (or care) who produced an output.
import { z } from "zod";
import type { Answers } from "../../config/questions";
import type { CriterionId } from "../../config/rubric";
import type { SharkId } from "../../config/sharks";
import type { ExportBlock, SweepBlock } from "./skills/types";

// ---------- What the model (or the operator) returns ----------

export const METHODS = ["TRIZ", "SCAMPER", "Analogy", "Random word"] as const;

export const IdeaOutput = z.object({
  name: z.string(),
  pitch: z.string().describe("one-line pitch"),
  target_customer: z.string(),
  problem_solved: z.string(),
  differentiation: z.string().describe("how it is different from existing listings"),
  price_point: z.string().describe("rough retail price in SGD, e.g. 'SGD 49–59'"),
  method: z.enum(METHODS),
  method_detail: z.string().describe("the specific move, e.g. 'Principle 1: Segmentation', 'Combine', 'like a Tamagotchi', 'lighthouse'"),
});
export type IdeaFields = z.infer<typeof IdeaOutput>;
export const IdeasOutput = z.object({ ideas: z.array(IdeaOutput) });

export const SCORE_KEYS = ["D1", "D2", "D3", "V1", "V2", "V3", "F1", "F2", "F3"] as const;
const Scores = z.object(Object.fromEntries(SCORE_KEYS.map((k) => [k, z.number().int()])) as Record<CriterionId, z.ZodNumber>);

export const SharkEvalOutput = z.object({
  evaluations: z.array(
    z.object({
      idea_number: z.number().int().describe("the number of the idea, as given"),
      scores: Scores,
      verdict: z.string().describe("2-3 sentences"),
      tough_question: z.string().describe("one tough question for the seller"),
    }),
  ),
});

export const RecommendationOutput = z.object({
  rationale: z.string().describe("one paragraph"),
});

// ---------- Stored session ----------

export type Condition = "human_only" | "chatgpt" | "our_tool";
export const CONDITIONS: { id: Condition; label: string }[] = [
  { id: "human_only", label: "Human-only" },
  { id: "chatgpt", label: "ChatGPT" },
  { id: "our_tool", label: "Our tool" },
];
export type Source = "operator" | "ai";
export type Producer = Source | "participant";

export interface Idea extends IdeaFields {
  id: string;
  origin: Producer; // who produced it (internal; never shown to sharks)
  status: "new" | "kept" | "edited" | "discarded" | "replaced";
  replaces: string | null; // regenerated card: the idea it replaced
  created_at: string;
}

export interface Evaluation {
  shark_id: SharkId;
  idea_id: string;
  scores: Record<CriterionId, number>;
  verdict: string;
  question: string;
}

export interface Panel {
  evaluations: Evaluation[];
  recommendation: { idea_id: string; rationale: string };
  filled_by: Source;
  created_at: string;
}

export type Slot = "ideas" | "regen" | "panel";
export interface Pending {
  slot: Slot;
  idea_id?: string; // for regen: the card being replaced
  requested_at: string;
}

export interface SessionEvent {
  at: string;
  type: string;
  detail?: unknown;
}

export interface ProblemParts {
  customer: string;
  need: string;
  goal: string;
}

export interface Session {
  undo?: { label: string; state: import("./undo").UndoState };
  id: string;
  version: 3;
  created_at: string;
  updated_at?: string; // set on every save; used to pick the newest copy
  kind: "flow" | "score"; // flow = our tool; score = "Score an idea" for any condition
  condition: Condition;
  source: Source; // who fills output slots: Wizard-of-Oz operator or the AI
  mock: boolean; // AI source without an API key: scripted demo answers
  answers: Answers;
  demo_case_loaded: boolean;
  answers_confirmed: boolean;
  problem: { draft: ProblemParts; parts: ProblemParts; text: string; confirmed: boolean };
  ideas: Idea[];
  ideas_reviewed: boolean;
  selected: string[];
  gate2_confirmed: boolean;
  pending: Pending | null;
  panel: Panel | null;
  panel_reviewed: boolean;
  gate3: { decision: "accepted" | "override"; chosen_id: string; reason: string } | null;
  outputs_by: Producer[]; // every producer of an output, for the debrief note
  sweep?: SweepBlock | null; // Gates 4a/4b: Skill Sweeper (after the Recommendation)
  export?: ExportBlock | null; // Gate 5: last build-skill export
  events: SessionEvent[];
  prompt_versions_used: Record<string, string>;
}
