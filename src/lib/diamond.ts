// The double diamond backbone (spec: ideation_part1c.md, section 1).
// Every step of the app belongs to one phase; every phase is diverge or converge,
// and that decides the AI's tone: Play mode (diverge) or Discipline mode (converge).
// Safe to import from both server and browser code.
import type { ModuleId } from "../../config/modules";
import type { Session } from "./schemas";

export type PhaseId = "discover" | "define" | "develop" | "deliver";
export type Tone = "play" | "discipline";

export const PHASES: { id: PhaseId; label: string; mode: "diverge" | "converge"; tone: Tone; goal: string }[] = [
  { id: "discover", label: "Discover", mode: "diverge", tone: "play", goal: "Open up the problem" },
  { id: "define", label: "Define", mode: "converge", tone: "discipline", goal: "Narrow to one problem" },
  { id: "develop", label: "Develop", mode: "diverge", tone: "play", goal: "Open up solutions" },
  { id: "deliver", label: "Deliver", mode: "converge", tone: "discipline", goal: "Narrow to the best" },
];

export const TONE_TEXT: Record<Tone, { label: string; text: string }> = {
  play: { label: "Play mode", text: "Encouraging and expansive. No criticism yet." },
  discipline: { label: "Discipline mode", text: "Rigorous, evidence-focused, critical." },
};

export const phaseOf = (id: PhaseId) => PHASES.find((p) => p.id === id)!;

// Steps the app has today, in order. `module` = only shown when that module is active.
export type StepId = "intake" | "summary" | "insights" | "hmw" | "ideas";
export const STEPS: { id: StepId; label: string; phase: PhaseId; module?: ModuleId }[] = [
  { id: "intake", label: "Intake", phase: "discover" },
  { id: "summary", label: "Summary", phase: "discover" },
  { id: "insights", label: "Insights", phase: "discover", module: "observations_insights" },
  { id: "hmw", label: "How might we", phase: "define", module: "hmw_framing" },
  { id: "ideas", label: "Mutation", phase: "develop" },
];

// Stages from the spec that are not built yet, shown greyed out in the diamond.
export const COMING: Record<PhaseId, string[]> = {
  discover: ["Context pull"],
  define: [],
  develop: [],
  deliver: ["The Tank", "Revision", "Prototype"],
};

/** Sessions created before modules existed have no `modules` field: treat as none active. */
export const isActive = (s: Session, id: ModuleId) => (s.modules ?? []).includes(id);

export const stepsFor = (s: Session) => STEPS.filter((st) => !st.module || isActive(s, st.module));

/** The furthest step this session has reached. */
export function currentStep(s: Session): StepId {
  if (!s.intake.finished || s.intake.has_own_idea === null) return "intake";
  if (!s.intake.summary_confirmed) return "summary";
  if (isActive(s, "observations_insights") && !s.discover?.confirmed) return "insights";
  if (isActive(s, "hmw_framing") && !s.define?.confirmed) return "hmw";
  return "ideas";
}

export const stepPhase = (id: StepId) => STEPS.find((s) => s.id === id)!.phase;
