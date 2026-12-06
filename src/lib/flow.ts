// The flow: steps, gates, problem statement template, DVF totals and ranking.
// Safe to import from both server and browser code.
import { GROUPS, RUBRIC, type Group } from "../../config/rubric";
import type { Answers } from "../../config/questions";
import type { Idea, ProblemParts, Session } from "./schemas";

export type StepId = "questions" | "gate1" | "ideas" | "gate2" | "entry" | "panel" | "gate3" | "final";

// Two main functions (the process-flow PDF's Function 1 and 2), each holding Double Diamond stages.
// phase 1 = Ideate (Discover, Define, Develop); phase 2 = Evaluate (Deliver).
export type Stage = "Discover" | "Define" | "Develop" | "Deliver";
export const FUNCTIONS = [
  { phase: 1, name: "Ideate" },
  { phase: 2, name: "Evaluate" },
] as const;
export const FLOW_STEPS: { id: StepId; label: string; stage: Stage; gate?: boolean; phase: 1 | 2 }[] = [
  { id: "questions", label: "Your context", stage: "Discover", phase: 1 },
  { id: "gate1", label: "Your brief", stage: "Define", gate: true, phase: 1 },
  { id: "ideas", label: "Three ideas", stage: "Develop", phase: 1 },
  { id: "panel", label: "Shark review", stage: "Deliver", phase: 2 },
  { id: "final", label: "Refine & test", stage: "Deliver", phase: 2 },
];
// "Score an idea": the same panel and rubric for ideas made outside the tool.
export const SCORE_STEPS: typeof FLOW_STEPS = [
  { id: "questions", label: "Your context", stage: "Discover", phase: 1 },
  { id: "entry", label: "Your ideas", stage: "Develop", phase: 1 },
  { id: "panel", label: "Shark review", stage: "Deliver", phase: 2 },
  { id: "final", label: "Refine & test", stage: "Deliver", phase: 2 },
];
/** Legacy step ids (gate2, gate3) shown as the step that now contains them. */
export const displayStep = (id: StepId): StepId => (id === "gate2" ? "ideas" : id === "gate3" ? "panel" : id);
export const stepsFor = (s: Session) => (s.kind === "score" ? SCORE_STEPS : FLOW_STEPS);

export function currentStep(s: Session): StepId {
  if (!s.answers_confirmed) return "questions";
  if (s.kind === "flow") {
    if (!s.problem.confirmed) return "gate1";
    if (!s.gate2_confirmed) return "ideas";
  } else if (!s.gate2_confirmed) return "entry";
  if (!s.gate3) return "panel";
  return "final";
}

// ---------- Gate 1: problem statement ----------

const firstSentence = (t: string) => (t.split(/(?<=[.!?])\s|\n/)[0] ?? "").trim().replace(/[.!?]$/, "");
const lowerFirst = (t: string) => (t ? t[0].toLowerCase() + t.slice(1) : t);

/** A first draft built only from the answers (no AI), so every session starts the same way. */
export function draftProblem(a: Answers): ProblemParts {
  const q1 = firstSentence(a.q1);
  const customer = q1.match(/\b(?:for|to)\s+(.+)$/i)?.[1] ?? q1;
  const need = firstSentence(a.q3)
    .replace(/^(they|customers|people|buyers)\s+(want|ask for|need)\s+/i, "")
    .replace(/^(something|a product|products|gadgets?|things?)\s+that\s+/i, "");
  const goal = firstSentence(a.q5).replace(/^(if|when)\s+/i, "");
  return { customer: customer.trim(), need: lowerFirst(need), goal: lowerFirst(goal) };
}

export const composeProblem = (p: ProblemParts) =>
  `How might we create a new product for ${p.customer || "[customer]"} that ${p.need || "[need]"} so that ${p.goal || "[goal]"}?`;

// ---------- Shark Panel results ----------

export interface IdeaResult {
  idea: Idea;
  groups: Record<Group, number>; // average across sharks of the group sum (out of 15)
  total: number; // out of 45
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function results(s: Session): IdeaResult[] {
  if (!s.panel) return [];
  const ids = [...new Set(s.panel.evaluations.map((e) => e.idea_id))];
  return ids
    .map((id) => {
      const evs = s.panel!.evaluations.filter((e) => e.idea_id === id);
      const groups = Object.fromEntries(
        GROUPS.map((g) => {
          const crit = RUBRIC.filter((c) => c.group === g).map((c) => c.id);
          const avg = evs.reduce((n, e) => n + crit.reduce((m, c) => m + (e.scores[c] ?? 0), 0), 0) / (evs.length || 1);
          return [g, round1(avg)];
        }),
      ) as Record<Group, number>;
      const idea = s.ideas.find((i) => i.id === id)!;
      return { idea, groups, total: round1(groups.Desirability + groups.Viability + groups.Feasibility) };
    })
    .filter((r) => r.idea)
    .sort((a, b) => b.total - a.total || b.groups.Desirability - a.groups.Desirability);
}

/** Ideas that go to the panel, in the order the participant sees them. */
export const panelIdeas = (s: Session) => s.selected.map((id) => s.ideas.find((i) => i.id === id)!).filter(Boolean);

/** Visible cards at Gate 2 (replaced cards are hidden; discarded stay visible, greyed). */
export const visibleIdeas = (s: Session) => s.ideas.filter((i) => i.status !== "replaced");

export const needsDebrief = (s: Session) => s.outputs_by.includes("operator");
