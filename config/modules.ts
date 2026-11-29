// Module toggles (spec: ideation_part1c.md). ONE place to switch concepts on or off.
//
// - `on`: the team's switch. Change it, save, and NEW sessions use the new set.
//   Existing sessions keep the set they were created with (stored on the session).
// - `built`: whether the code for this module exists yet. A module only becomes
//   active when it is both `on` and `built`, so the run log never claims a
//   module was used when it was not.
//
// Plain-language explanations for teammates: docs/concepts.md

export type ModuleId =
  | "hmw_framing"
  | "observations_insights"
  | "story_probing"
  | "desirability_only"
  | "human_analogy"
  | "technique_variant"
  | "boden_check"
  | "predict_first"
  | "sense_check"
  | "coevolution_revision"
  | "incubation"
  | "experience_framing"
  | "reverse_brainstorm"
  | "jtbd"
  | "errc"
  | "premortem"
  | "assumption_map";

export interface ModuleDef {
  code: string; // short label shown in the UI, e.g. "M1"
  name: string;
  phase: "discover" | "define" | "develop" | "deliver";
  on: boolean;
  built: boolean;
  concept: string; // concept + source, for the report
}

export const MODULES: Record<ModuleId, ModuleDef> = {
  // ---------- Core modules (ON by default) ----------

  // M1. Stanford d.school: the problem statement step ("How might we...").
  hmw_framing: {
    code: "M1", name: "How might we framing", phase: "define", on: true, built: true,
    concept: "Problem statement step (Stanford d.school design thinking).",
  },
  // M2. Design thinking slides: jot observations, then interpret them as insights.
  observations_insights: {
    code: "M2", name: "Observations vs insights", phase: "discover", on: true, built: true,
    concept: "Observations vs insights (design thinking slides).",
  },
  // M3. Design thinking slides: from Five Whys to "why, why not, how, tell me a story".
  story_probing: {
    code: "M3", name: "Story probing", phase: "discover", on: true, built: true,
    concept: "Why / why not / how / tell me about a time (design thinking slides).",
  },
  // M4. Design thinking slides: only desirability during brainstorming;
  //     feasibility and viability wait for the converge phase.
  desirability_only: {
    code: "M4", name: "Desirability-only ideation", phase: "develop", on: true, built: true,
    concept: "Desirability before feasibility and viability (design thinking slides).",
  },
  // M5. Hofstadter & Sander via Mitchell (analogy underlies concepts); Bubeck et al.
  human_analogy: {
    code: "M5", name: "Human-picked distant analogies", phase: "develop", on: true, built: false,
    concept: "Analogy as the core of thought (Hofstadter & Sander, via Mitchell).",
  },
  // M6. Drucker (2002) seven sources; de Bono random stimulus. See TECHNIQUE below.
  technique_variant: {
    code: "M6", name: "Second generation technique", phase: "develop", on: true, built: false,
    concept: "Drucker's seven sources of innovation; de Bono's random stimulus.",
  },
  // M7. Boden: combinational / exploratory / transformational creativity.
  boden_check: {
    code: "M7", name: "Boden label check", phase: "deliver", on: true, built: false,
    concept: "Boden's three types of creativity (Lecture 4).",
  },
  // M8. Cognitive surrender (Shaw & Nave); Mitchell (2026) on evaluating AI.
  predict_first: {
    code: "M8", name: "Predict before verdict", phase: "deliver", on: true, built: false,
    concept: "Cognitive surrender (Shaw & Nave, Lecture 1).",
  },
  // M9. Mitchell (2019) barrier of meaning; Bender & Koller (2020) grounding.
  sense_check: {
    code: "M9", name: "Real-world sense check", phase: "deliver", on: true, built: false,
    concept: "Barrier of meaning (Mitchell 2019); grounding (Bender & Koller 2020).",
  },
  // M10. Design thinking slides: co-evolution of problem and solution spaces.
  coevolution_revision: {
    code: "M10", name: "Problem-or-solution revision", phase: "deliver", on: true, built: false,
    concept: "Co-evolution of problem and solution (design thinking slides).",
  },

  // ---------- Optional modules (OFF by default) ----------
  incubation: { code: "O1", name: "Incubation pause", phase: "deliver", on: false, built: false, concept: "Preparation, incubation, illumination, validation (Lecture 4)." },
  experience_framing: { code: "O2", name: "Experience framing", phase: "develop", on: false, built: false, concept: "Solutions as experiences (design thinking slides)." },
  reverse_brainstorm: { code: "O3", name: "Reverse brainstorming", phase: "develop", on: false, built: false, concept: "Reverse brainstorming." },
  jtbd: { code: "O4", name: "Jobs to be done", phase: "discover", on: false, built: false, concept: "Jobs to be done (Christensen)." },
  errc: { code: "O5", name: "ERRC grid", phase: "deliver", on: false, built: false, concept: "ERRC grid (Kim & Mauborgne, Blue Ocean Strategy)." },
  premortem: { code: "O6", name: "Premortem", phase: "deliver", on: false, built: false, concept: "Premortem (Gary Klein)." },
  assumption_map: { code: "O7", name: "Assumption map", phase: "deliver", on: false, built: false, concept: "Assumption mapping (lean startup)." },
};

// M6 generation technique. Only "mutation" (Business Model Mutation) is built so far.
// Planned: "drucker" | "random_stimulus" | "combined".
export const TECHNIQUE = "mutation";

/** Modules that are switched on AND built. Stored on every new session. */
export function activeModules(): ModuleId[] {
  return (Object.keys(MODULES) as ModuleId[]).filter((id) => MODULES[id].on && MODULES[id].built);
}
