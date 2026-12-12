// The design-methods knowledge graph: every method in Vijay Kumar, "101 Design Methods: A Structured
// Approach for Driving Innovation in Your Organization" (Wiley, 2012), linked to the part of this app
// that does that job. Method names and numbers are from the book's table of contents (Wiley's TOC
// PDF, read 2026-12-12); every description and link here is this project's own wording, not the
// book's text. A link says which method is the CLOSEST match in the book for a feature; it does not
// claim the feature follows the book step by step.
//
// Status of each link:
//   engine      the app already does this job (named as the book names it)
//   new         added to the engine from the book (Ten Types of Innovation, prompt v1.7)
//   needs_input waits for real user observations from the team (see `OBSERVATION_CHAIN`)
// Methods without a link are listed in the graph as "not used", so the report can say so.
// Pure data: safe on the server, in the browser and in tests.

export const DESIGN_METHODS_SOURCE = {
  title: "101 Design Methods: A Structured Approach for Driving Innovation in Your Organization",
  author: "Vijay Kumar",
  publisher: "Wiley",
  year: 2012,
  isbn: "978-1-118-08346-8",
  url: "https://www.wiley.com/en-us/101+Design+Methods%3A+A+Structured+Approach+for+Driving+Innovation+in+Your+Organization-p-9781118083468",
  note: "Method names and numbers from the book's table of contents. Descriptions and links are this project's own.",
} as const;

export const DESIGN_MODES = [
  { n: 1, name: "Sense Intent" },
  { n: 2, name: "Know Context" },
  { n: 3, name: "Know People" },
  { n: 4, name: "Frame Insights" },
  { n: 5, name: "Explore Concepts" },
  { n: 6, name: "Frame Solutions" },
  { n: 7, name: "Realize Offerings" },
] as const;

/** All 101 methods, "mode.index" and name, in the book's order. */
export const DESIGN_METHODS: readonly { id: string; name: string }[] = [
  ["1.1", "Buzz Reports"], ["1.2", "Popular Media Scan"], ["1.3", "Key Facts"], ["1.4", "Innovation Sourcebook"], ["1.5", "Trends Expert Interview"], ["1.6", "Keyword Bibliometrics"], ["1.7", "Ten Types of Innovation Framework"], ["1.8", "Innovation Landscape"], ["1.9", "Trends Matrix"], ["1.10", "Convergence Map"], ["1.11", "From…To Exploration"], ["1.12", "Initial Opportunity Map"], ["1.13", "Offering-Activity-Culture Map"], ["1.14", "Intent Statement"],
  ["2.1", "Contextual Research Plan"], ["2.2", "Popular Media Search"], ["2.3", "Publications Research"], ["2.4", "Eras Map"], ["2.5", "Innovation Evolution Map"], ["2.6", "Financial Profile"], ["2.7", "Analogous Models"], ["2.8", "Competitors-Complementors Map"], ["2.9", "Ten Types of Innovation Diagnostics"], ["2.10", "Industry Diagnostics"], ["2.11", "SWOT Analysis"], ["2.12", "Subject Matter Experts Interview"], ["2.13", "Interest Groups Discussion"],
  ["3.1", "Research Participant Map"], ["3.2", "Research Planning Survey"], ["3.3", "User Research Plan"], ["3.4", "Five Human Factors"], ["3.5", "POEMS"], ["3.6", "Field Visit"], ["3.7", "Video Ethnography"], ["3.8", "Ethnographic Interview"], ["3.9", "User Pictures Interview"], ["3.10", "Cultural Artifacts"], ["3.11", "Image Sorting"], ["3.12", "Experience Simulation"], ["3.13", "Field Activity"], ["3.14", "Remote Research"], ["3.15", "User Observations Database"],
  ["4.1", "Observations to Insights"], ["4.2", "Insights Sorting"], ["4.3", "User Observation Database Queries"], ["4.4", "User Response Analysis"], ["4.5", "ERAF Systems Diagram"], ["4.6", "Descriptive Value Web"], ["4.7", "Entities Position Map"], ["4.8", "Venn Diagramming"], ["4.9", "Tree/Semi-Lattice Diagramming"], ["4.10", "Symmetric Clustering Matrix"], ["4.11", "Asymmetric Clustering Matrix"], ["4.12", "Activity Network"], ["4.13", "Insights Clustering Matrix"], ["4.14", "Semantic Profile"], ["4.15", "User Groups Definition"], ["4.16", "Compelling Experience Map"], ["4.17", "User Journey Map"], ["4.18", "Summary Framework"], ["4.19", "Design Principles Generation"], ["4.20", "Analysis Workshop"],
  ["5.1", "Principles to Opportunities"], ["5.2", "Opportunity Mind Map"], ["5.3", "Value Hypothesis"], ["5.4", "Persona Definition"], ["5.5", "Ideation Session"], ["5.6", "Concept-Generating Matrix"], ["5.7", "Concept Metaphors and Analogies"], ["5.8", "Role-Play Ideation"], ["5.9", "Ideation Game"], ["5.10", "Puppet Scenario"], ["5.11", "Behavioral Prototype"], ["5.12", "Concept Prototype"], ["5.13", "Concept Sketch"], ["5.14", "Concept Scenarios"], ["5.15", "Concept Sorting"], ["5.16", "Concept Grouping Matrix"], ["5.17", "Concept Catalog"],
  ["6.1", "Morphological Synthesis"], ["6.2", "Concept Evaluation"], ["6.3", "Prescriptive Value Web"], ["6.4", "Concept-Linking Map"], ["6.5", "Foresight Scenario"], ["6.6", "Solution Diagramming"], ["6.7", "Solution Storyboard"], ["6.8", "Solution Enactment"], ["6.9", "Solution Prototype"], ["6.10", "Solution Evaluation"], ["6.11", "Solution Roadmap"], ["6.12", "Solution Database"], ["6.13", "Synthesis Workshop"],
  ["7.1", "Strategy Roadmap"], ["7.2", "Platform Plan"], ["7.3", "Strategy Plan Workshop"], ["7.4", "Pilot Development and Testing"], ["7.5", "Implementation Plan"], ["7.6", "Competencies Plan"], ["7.7", "Team Formation Plan"], ["7.8", "Vision Statement"], ["7.9", "Innovation Brief"],
].map(([id, name]) => ({ id, name }));

export type LinkStatus = "engine" | "new" | "needs_input";
export interface MethodLink {
  method: string; // DESIGN_METHODS id
  status: LinkStatus;
  /** The screen or step of this app. */
  feature: string;
  /** How the feature does the method's job, in this project's words. */
  how: string;
  /** Where it lives in the code. */
  where: string;
}

/** The edges of the graph: book method → the part of the app that does that job. */
export const METHOD_LINKS: readonly MethodLink[] = [
  { method: "1.7", status: "new", feature: "Ideas: an innovation type per idea", how: "Each idea in an area is handed a different type of innovation (performance, system, service, channel, brand, engagement, profit model, network), so ideas differ in kind, not only in wording.", where: "config/tank/design-methods.ts · prompts/tank_area_ideas.v1.7.md" },
  { method: "1.11", status: "engine", feature: "Play: the what-if card", how: "A playful what-if moves the brief from today's framing to a deliberately different one before any idea is made.", where: "config/tank/rulebreak-cards.ts" },
  { method: "1.14", status: "engine", feature: "Brief", how: "Five answers become one structured statement of who, what problem and which limits; every model gets the same one.", where: "src/lib/tank/brief.ts" },
  { method: "2.7", status: "engine", feature: "Ideas: the forced analogy", how: "Each idea borrows the working logic of one distant field (54 domains), never its look.", where: "config/tank/analogy-domains.ts" },
  { method: "2.8", status: "engine", feature: "Ideas: real rival and closest products", how: "Every idea must name the existing product it sits next to; the reference catalogue shows its closest real products.", where: "config/tank/referenceProducts.ts · src/lib/tank/productReferences.ts" },
  { method: "3.4", status: "needs_input", feature: "User observations (planned)", how: "A frame for the team's real observations: physical, cognitive, social, cultural and emotional factors.", where: "waits for the team's observations" },
  { method: "3.5", status: "needs_input", feature: "User observations (planned)", how: "A frame for the team's real observations: the people, objects, environments, messages and services around the problem.", where: "waits for the team's observations" },
  { method: "4.1", status: "needs_input", feature: "Insights from observations (planned)", how: "Turn each real observation into an insight about why it happens.", where: "waits for the team's observations" },
  { method: "4.17", status: "engine", feature: "Ideas: the moment of use", how: "Every idea must differ from the plain chat's answers in when and where in the home it steps in, not only in shape.", where: "prompts/tank_area_ideas.v1.7.md (off-limits rule)" },
  { method: "4.19", status: "needs_input", feature: "Design principles (planned)", how: "Turn the insights into a few principles every idea must respect.", where: "waits for the team's observations" },
  { method: "5.1", status: "needs_input", feature: "Opportunities (planned)", how: "Turn each principle into an opportunity the ideas prompt starts from.", where: "waits for the team's observations" },
  { method: "5.3", status: "engine", feature: "Ideas: price and buyer", how: "Every idea states a plausible price and who in the household wants it, and why now.", where: "product test, prompts/tank_area_ideas.v1.7.md" },
  { method: "5.4", status: "engine", feature: "Brief: the target user", how: "The brief names one target user that every idea must serve.", where: "config/tank/questions.ts" },
  { method: "5.5", status: "engine", feature: "Ideas: the board", how: "Several models write ideas for the same brief at the same time, each from different pushes.", where: "src/lib/tank/ideaBoard.ts" },
  { method: "5.6", status: "engine", feature: "Ideas: industries × slots", how: "Four kinds of device × three ideas each, every cell with its own analogy, form, signal, seed and principle.", where: "src/lib/tank/ideaBoard.ts (planIndustries)" },
  { method: "5.7", status: "engine", feature: "Ideas: analogy and seed object", how: "A distant field and an everyday object from the antialgorithm seed lend each idea a working logic.", where: "config/tank/analogy-domains.ts · config/tank/antialgorithm.ts" },
  { method: "5.8", status: "engine", feature: "Play: the wild-card persona", how: "An eccentric person from another world looks at the brief and says what they would notice or refuse.", where: "config/tank/personas.ts" },
  { method: "5.12", status: "engine", feature: "Prototype: the 3D model", how: "A kept idea becomes a printable solid you can turn, resize and score.", where: "src/lib/tank/cad.ts" },
  { method: "5.15", status: "engine", feature: "Ideas: the novelty × practicality map", how: "Ideas are sorted on two axes, how far from the plain answer and how easy to deliver, into four corners.", where: "src/lib/tank/practicality.ts" },
  { method: "6.1", status: "engine", feature: "Ideas: fixed form and signal", how: "The server combines a familiar form and a main sensing signal for each idea, so the options are crossed on purpose, not left to the model.", where: "config/tank/product-axes.ts" },
  { method: "6.2", status: "engine", feature: "Ideas: practicality estimate", how: "A model scores each idea 0–100 against the brief's budget, size and build limits.", where: "prompts/tank_practicality.v1.0.md" },
  { method: "6.10", status: "engine", feature: "Sharks: the panel", how: "Four judges score desirability, viability and feasibility; the ranking is computed in code.", where: "src/lib/tank/panel.ts" },
  { method: "6.11", status: "engine", feature: "Plan: milestones", how: "Eight weeks in four phases, each ending in a pass/fail gate.", where: "src/lib/tank/launchPlan.ts" },
  { method: "7.4", status: "engine", feature: "Plan: pass/fail gates", how: "Each phase is a small pilot with a stated test before money is spent on the next.", where: "src/lib/tank/launchPlan.ts" },
  { method: "7.9", status: "engine", feature: "Plan: report and Business Model Canvas", how: "The winning concept, its plan and its canvas as one document to hand on.", where: "src/lib/tank/exports.ts · src/lib/tank/bmc.ts" },
];

/** Waits for the team's real user observations: 3.4/3.5 frame them, then 4.1 → 4.19 → 5.1. */
export const OBSERVATION_CHAIN = ["3.5", "4.1", "4.19", "5.1"] as const;

// ---------- 1.7 Ten Types of Innovation, as a push for the engine's ideas ----------

/**
 * The innovation types handed to ideas: the ten types that apply to a product sold online (the two
 * internal ones, structure and process, are left out). Names follow the widely used Ten Types
 * framework the book presents (method 1.7); the hints are this project's own.
 */
export const INNOVATION_TYPES = [
  { id: "performance", name: "Product performance", hint: "the new part is what the device itself does better or differently" },
  { id: "system", name: "Product system", hint: "the new part is how it works with things the household already has" },
  { id: "service", name: "Service", hint: "the new part is the help, care or follow-up that comes with it" },
  { id: "channel", name: "Channel", hint: "the new part is where and how people come across it, get it or pass it on" },
  { id: "brand", name: "Brand", hint: "the new part is what owning it says, and the promise it makes" },
  { id: "engagement", name: "Customer engagement", hint: "the new part is the habit or ritual it builds around the problem" },
  { id: "profit", name: "Profit model", hint: "the new part is how it is paid for: refills, sharing, renting, pay per use" },
  { id: "network", name: "Network", hint: "the new part is who it connects with: a school, a clinic, a shop, neighbours" },
] as const;
export type InnovationType = (typeof INNOVATION_TYPES)[number];

export const innovationText = (t: InnovationType) => `Innovation type (Ten Types): ${t.name}: ${t.hint}`;

/**
 * One type per idea for `n` ideas of one area, all different within the area, preferring types used
 * least in this session so far (`used`, by name).
 */
export function pickInnovationTypes(n: number, used: readonly string[], rng: () => number = Math.random): InnovationType[] {
  const count = (t: InnovationType) => used.filter((u) => u === t.name).length;
  const order = [...INNOVATION_TYPES].map((t) => ({ t, k: count(t), r: rng() })).sort((a, b) => a.k - b.k || a.r - b.r).map((x) => x.t);
  return Array.from({ length: n }, (_, k) => order[k % order.length]);
}
