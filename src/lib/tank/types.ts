// The data contract for the seven-stage "Deep Tank" journey (see documentation/BUILD.md).
// Pure types and zod schemas: safe to import from server code, browser code and tests.
// The "...Output" schemas are what we ask a model to return. They use only required,
// simple fields so the same schema works for Claude, GPT and small open-weight models.
import { z } from "zod";

export const TANK_VERSION = 1 as const;

// ---------- Models (Stage 3) ----------

export const PROVIDERS = [
  { id: "claude", label: "Claude", vendor: "Anthropic", letter: "C", shape: "circle" },
  { id: "gpt", label: "GPT", vendor: "OpenAI", letter: "G", shape: "square" },
  { id: "open", label: "Open-weight", vendor: "Open-weight model", letter: "O", shape: "triangle" },
] as const;
export type ProviderId = (typeof PROVIDERS)[number]["id"];
export const PROVIDER_IDS = PROVIDERS.map((p) => p.id) as ProviderId[];
export const providerInfo = (id: ProviderId) => PROVIDERS.find((p) => p.id === id)!;

/** What /api/tank/status reports for each model lane. Never includes keys. */
export interface ProviderStatus {
  id: ProviderId;
  label: string;
  model: string; // the model id that would be called
  live: boolean; // a key is set (or the local server answers) and MOCK_AI is not true
  note: string; // plain-English state, e.g. "Add OPENAI_API_KEY to .env.local"
}

export interface BackendHealth {
  ok: boolean;
  embed_engine: string | null; // e.g. "bge-small-en-v1.5"; null when the model could not load
  cad_engine: string | null; // e.g. "manifold3d 3.2.1"
}

export interface TankStatus {
  providers: ProviderStatus[];
  live_count: number;
  forced_demo: boolean; // MOCK_AI=true
  backend: BackendHealth | null; // null = the Python service is not running
  /** False on a host where server instances do not share a disk: the browser then carries the session. */
  shared_storage?: boolean;
}

// ---------- Stage 1: guided ideation ----------

export const BRIEF_FIELDS = ["target_user", "problem", "context", "constraints", "budget"] as const;
export type BriefField = (typeof BRIEF_FIELDS)[number];
export type BriefAnswers = Record<BriefField, string>;
export const EMPTY_ANSWERS: BriefAnswers = { target_user: "", problem: "", context: "", constraints: "", budget: "" };

// ---------- Stage 2: foolishness ----------

export const RULE_BREAK_KINDS = ["goal", "constraint", "environment", "borrow", "custom"] as const;
export type RuleBreakKind = (typeof RULE_BREAK_KINDS)[number];

/** A rule-break card. The one the user picks (or writes) is saved in the brief as the provocation. */
export interface Provocation {
  id: string;
  kind: RuleBreakKind;
  title: string; // e.g. "Change the goal"
  text: string; // the specific rule-break for this brief
  source: "deck" | "ai" | "user";
}

/** A wild-card persona that reframes the brief (e.g. a Star Trek engineer, a 1920s toymaker). */
export interface Persona {
  id: string;
  name: string; // "A 1920s toymaker"
  world: string; // where and when they come from
  lens: string; // how they would look at this brief
  source: "deck" | "ai";
}

/** The structured product brief (JSON). Everything later stages need. */
export interface Brief {
  target_user: string;
  problem: string;
  context_of_use: string;
  constraints: string[];
  budget: string;
  challenge: string; // "How might we ...?" in one sentence
  provocation: Provocation | null; // Stage 2. Required before generation.
  persona: Persona | null; // Stage 2 wild card. Optional.
}

export const CardsOutput = z.object({
  cards: z.array(
    z.object({
      kind: z.enum(["goal", "constraint", "environment", "borrow"]),
      title: z.string().describe("3-5 words, an instruction, e.g. 'Change the goal'"),
      text: z.string().describe("one or two sentences: the specific rule to break for THIS brief"),
    }),
  ),
});

export const PersonasOutput = z.object({
  personas: z.array(
    z.object({
      name: z.string().describe("e.g. 'A Star Trek engineer'"),
      world: z.string().describe("where and when they come from, one short phrase"),
      lens: z.string().describe("one or two sentences: how this person would reframe the brief"),
    }),
  ),
});

// ---------- Stage 3 and 3b: options and the Idea Tree ----------

export type IdeaSet = "baseline" | "platform";
export type IdeaOp = "generate" | "iterate" | "mutate" | "merge";
/** Who drove a branch: an AI model on its own, a human edit, or a rule-break card. */
export type Driver = "model" | "human" | "rulebreak";

const ideaFields = {
  name: z.string().describe("product name, 1 to 4 words"),
  pitch: z.string().describe("one-line pitch a shopper would understand"),
  description: z.string().describe("3 to 5 sentences: what it is, how it works, why this user wants it"),
  materials: z.array(z.string()).describe("2 to 5 materials or components"),
  length_mm: z.number().describe("rough overall length in millimetres"),
  width_mm: z.number().describe("rough overall width in millimetres"),
  height_mm: z.number().describe("rough overall height in millimetres"),
  form: z
    .string()
    .describe("parametric 3D description: the main solids and how they join, with 3 to 5 named key parameters and their values in mm"),
};
export const BaselineIdeaOutput = z.object(ideaFields);
export const PlatformIdeaOutput = z.object({
  ...ideaFields,
  analogy: z.string().describe("the distant analogy used and exactly what was borrowed from it"),
});
export const BaselineIdeasOutput = z.object({ ideas: z.array(BaselineIdeaOutput) });
export const PlatformIdeasOutput = z.object({ ideas: z.array(PlatformIdeaOutput) });
/** One new idea grown in the Idea Tree (iterate, mutate or merge). */
export const BranchIdeaOutput = z.object({
  ...ideaFields,
  change: z.string().describe("one sentence: what changed from the parent idea(s) and why"),
});

export interface Dimensions {
  length_mm: number;
  width_mm: number;
  height_mm: number;
}

export interface IdeaContent {
  name: string;
  pitch: string;
  description: string;
  materials: string[];
  dimensions: Dimensions;
  form: string;
  analogy: string | null; // platform ideas: the forced distant analogy
}

export interface Idea extends IdeaContent {
  id: string;
  set: IdeaSet;
  op: IdeaOp;
  driver: Driver;
  provider: ProviderId; // the model lane that wrote it
  model: string; // the model id (or "demo")
  demo: boolean; // scripted sample output, not a real model call
  parents: string[]; // [] generated, [parent] iterate/mutate, [a, b] merge
  instruction: string | null; // the human's typed change, the mutation twist, or the merge note
  card: Provocation | null; // the rule-break card used for this branch, if any
  change: string | null; // what changed from the parent(s), in the model's words
  planted: boolean; // shown in the Idea Tree
  seed: boolean; // one of the root seeds
  pruned: boolean; // closed as a dead end (never deleted)
  shortlisted: boolean; // sent to Prototype and the Sharks
  model3d: Model3D | null; // Stage 5
  created_at: string;
}

export interface GenRun {
  provider: ProviderId;
  set: IdeaSet;
  status: "pending" | "ok" | "error";
  model: string;
  demo: boolean;
  started_at: string;
  finished_at: string | null;
  error: string | null;
  idea_ids: string[];
  analogy_domains: string[]; // platform runs: the distant domains that were forced
  prompt_version: string | null;
}

// ---------- Stage 5: parametric CAD ----------
//
// A shape program is a small, safe CAD language: named parameters (the sliders) and an
// ordered list of parts. Parts are applied in order: "add" unions the part with everything
// so far, "cut" subtracts it. Every number is an EXPRESSION string in millimetres or degrees
// that may use parameter keys, + - * / ( ) and min() max() abs() sqrt(), e.g. "body_d / 2 - wall".
// Every shape is defined sitting on its base: `at` is the centre of the part's bottom face.
// The Python backend evaluates the program with a real CSG kernel and returns STL and OpenSCAD.

export const SHAPES = ["box", "cylinder", "sphere", "torus"] as const;
export type ShapeKind = (typeof SHAPES)[number];
/** Number of `size` entries each shape needs. */
export const SHAPE_SIZE: Record<ShapeKind, { count: number; meaning: string }> = {
  box: { count: 3, meaning: "[x size, y size, z size]" },
  cylinder: { count: 3, meaning: "[bottom diameter, top diameter, height] (top = bottom for a straight cylinder, 0 for a cone)" },
  sphere: { count: 1, meaning: "[diameter]" },
  torus: { count: 2, meaning: "[ring diameter (centre of tube to centre of tube), tube diameter]" },
};

export const ShapeProgramOutput = z.object({
  params: z
    .array(
      z.object({
        key: z.string().describe("snake_case name used in expressions, e.g. body_d"),
        label: z.string().describe("plain-English slider label, e.g. 'Body diameter'"),
        value: z.number().describe("default value in mm"),
        min: z.number(),
        max: z.number(),
      }),
    )
    .describe("3 to 6 key dimensions the user can tweak with sliders"),
  parts: z
    .array(
      z.object({
        name: z.string().describe("what this part is, e.g. 'water reservoir'"),
        op: z.enum(["add", "cut"]),
        shape: z.enum(SHAPES),
        size: z
          .array(z.string())
          .describe("expressions in mm. box: [x, y, z]. cylinder: [bottom diameter, top diameter, height]. sphere: [diameter]. torus: [ring diameter, tube diameter]"),
        round: z.string().describe("box only: corner radius of the vertical edges; '0' for sharp corners or any other shape"),
        sides: z.number().int().describe("cylinder only: 0 for round, or 3 to 12 for a prism with that many sides; 0 for other shapes"),
        at: z.array(z.string()).describe("[x, y, z] expressions: the centre of this part's BASE (its bottom face), in mm"),
        rot: z.array(z.string()).describe("[rx, ry, rz] expressions: rotation in degrees about the base centre; ['0','0','0'] for upright"),
        repeat: z.number().int().describe("1 for a single part; n > 1 for n copies spaced evenly around the vertical (Z) axis through the origin"),
      }),
    )
    .describe("ordered parts; the first must be 'add'"),
  notes: z.string().describe("one sentence on print orientation and whether supports are needed"),
});

export interface ShapeParam {
  key: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
}
export interface ShapePart {
  name: string;
  op: "add" | "cut";
  shape: ShapeKind;
  size: string[];
  round: string;
  sides: number;
  at: [string, string, string];
  rot: [string, string, string];
  repeat: number;
}
export interface ShapeProgram {
  params: ShapeParam[];
  parts: ShapePart[];
  notes: string;
}

/** The Python backend's printability check. `printable` = every blocking check passed. */
export interface PrintReport {
  printable: boolean;
  watertight: boolean; // a closed, manifold solid
  components: number; // separate solid pieces (must be 1)
  fits_bed: boolean; // inside a 220 x 220 x 250 mm printer volume
  bbox_mm: [number, number, number];
  volume_cm3: number;
  footprint_mm2: number; // area touching the print bed
  overhang_pct: number; // share of the surface that overhangs by more than 45 degrees
  triangles: number;
  est_grams: number; // PLA at 20% infill, rough
  warnings: string[]; // plain English, most important first
}

export interface Model3D {
  program: ShapeProgram;
  values: Record<string, number>; // current slider values, by param key
  source: "model" | "repaired" | "fallback" | "demo"; // model = built first time; repaired = fixed after backend feedback; fallback = simplified solid; demo = scripted
  provider: ProviderId | null; // the model that wrote the program (null for fallback/demo)
  model: string;
  hash: string | null; // key of the built mesh in the cache (null until built)
  report: PrintReport | null; // null until the backend has built it
  attempts: number; // model attempts used
  error: string | null; // why it could not be built (backend offline, invalid program)
  updated_at: string;
}

/** POST /api/tank/cad/build response. */
export interface CadBuild {
  hash: string;
  stl_b64: string; // binary STL, base64
  scad: string; // equivalent OpenSCAD source with customizer sliders
  report: PrintReport;
}

// ---------- Stage 4: divergence and novelty ----------

export interface NoveltyPoint {
  x: number; // 2D map position, roughly -1..1
  y: number;
  dist: number; // cosine distance from the centre of the baseline ideas
  index: number; // 0-100 novelty index (see novelty.ts)
  rarity: number; // mean cosine distance to its 3 nearest neighbours; higher = rarer
  rank: number; // 1 = rarest of all ideas
  nearest_other_model: number | null; // distance to the closest idea written by a different model
}
export interface SetStats {
  n: number;
  diversity: number; // mean pairwise cosine distance inside the set
  mean_dist: number; // mean distance from the baseline centre
  mean_index: number; // mean novelty index
}
export interface NoveltyState {
  engine: string; // which embedding produced this, e.g. "bge-small-en-v1.5" or "lexical"
  computed_at: string;
  n: number; // ideas included
  points: Record<string, NoveltyPoint>; // by idea id
  sets: { baseline: SetStats | null; platform: SetStats | null; tree: SetStats | null }; // tree = ideas grown in the Idea Tree
  models: { provider: ProviderId; baseline: SetStats | null; platform: SetStats | null }[];
  disagreement: { a: ProviderId; b: ProviderId; baseline: number | null; platform: number | null }[]; // distance between two models' centres
  uplift: number | null; // platform diversity divided by baseline diversity
  baseline_radius: number; // typical baseline distance from the baseline centre: the yardstick for the index
}

// ---------- Stage 6: Shark panel ----------

export const LENSES = [
  { id: "desirability", label: "Desirability", framework: "Design thinking", question: "Do people want it?" },
  { id: "feasibility", label: "Feasibility", framework: "Design thinking", question: "Can it be made?" },
  { id: "viability", label: "Viability", framework: "Design thinking", question: "Does the money work?" },
  { id: "market_need", label: "Market need", framework: "Drucker's sources of innovation", question: "Which source of innovation does it tap?" },
  { id: "novelty", label: "Novelty", framework: "Boden's levels of creativity", question: "How new is it, and in what way?" },
] as const;
export type LensId = (typeof LENSES)[number]["id"];
export const LENS_IDS = LENSES.map((l) => l.id) as LensId[];
export const LENS_MAX = 10;
export const TOTAL_MAX = LENS_IDS.length * LENS_MAX; // 50

export const DRUCKER_SOURCES = [
  { id: "unexpected", label: "The unexpected" },
  { id: "incongruity", label: "An incongruity" },
  { id: "process_need", label: "A process need" },
  { id: "industry_change", label: "Industry or market change" },
  { id: "demographics", label: "Demographics" },
  { id: "perception", label: "A change in perception" },
  { id: "new_knowledge", label: "New knowledge" },
  { id: "none", label: "No clear source" },
] as const;
export type DruckerSource = (typeof DRUCKER_SOURCES)[number]["id"];

export const BODEN_LEVELS = [
  { id: "derivative", label: "Derivative", gloss: "A copy of what already exists." },
  { id: "combinational", label: "Combinational", gloss: "Familiar ideas joined in an unfamiliar way." },
  { id: "exploratory", label: "Exploratory", gloss: "A new place inside a known style." },
  { id: "transformational", label: "Transformational", gloss: "Breaks a rule of the style itself." },
] as const;
export type BodenLevel = (typeof BODEN_LEVELS)[number]["id"];

const score = (what: string) => z.number().int().describe(`${what}: whole number from 1 (very weak) to 10 (outstanding)`);
export const SharkEvalOutput = z.object({
  evaluations: z.array(
    z.object({
      option: z.number().int().describe("the option number, exactly as given"),
      desirability: score("desirability"),
      desirability_why: z.string().describe("one sentence"),
      feasibility: score("feasibility"),
      feasibility_why: z.string().describe("one sentence"),
      viability: score("viability"),
      viability_why: z.string().describe("one sentence"),
      market_need: score("market need"),
      market_need_why: z.string().describe("one sentence naming the evidence of need"),
      drucker_source: z.enum(DRUCKER_SOURCES.map((d) => d.id) as [DruckerSource, ...DruckerSource[]]),
      novelty: score("novelty"),
      novelty_why: z.string().describe("one sentence"),
      boden_level: z.enum(BODEN_LEVELS.map((b) => b.id) as [BodenLevel, ...BodenLevel[]]),
      generic_penalty: z.number().int().describe("Contrarian Shark only: 0 to 10 points taken off for being generic or close to the baseline. Every other Shark gives 0."),
      stance: z.enum(["in", "out"]),
      verdict: z.string().describe("two sentences in the Shark's own voice"),
      question: z.string().describe("one tough question the seller must answer"),
    }),
  ),
});
export const RecommendationOutput = z.object({ rationale: z.string().describe("one short paragraph") });

export interface SharkEvaluation {
  shark_id: string;
  idea_id: string;
  scores: Record<LensId, number>; // 1-10
  why: Record<LensId, string>;
  drucker_source: DruckerSource;
  boden_level: BodenLevel;
  generic_penalty: number; // 0-10, Contrarian only
  stance: "in" | "out";
  verdict: string;
  question: string;
}
export interface PanelRank {
  idea_id: string;
  lens: Record<LensId, number>; // average across Sharks, 1 decimal
  subtotal: number; // sum of the five lens averages, out of 50
  penalty: number; // the Contrarian's generic penalty
  total: number; // subtotal - penalty, floor 0
  ins: number;
  outs: number;
}
export interface PanelSplit {
  idea_id: string;
  lens: LensId;
  low: { shark_id: string; score: number };
  high: { shark_id: string; score: number };
  gap: number;
}
export interface PanelState {
  option_ids: string[]; // the ideas judged, in the order the Sharks saw them
  control_id: string | null; // the baseline idea included as a control, if any
  evaluations: SharkEvaluation[];
  ranking: PanelRank[]; // best first
  splits: PanelSplit[]; // where the Sharks disagree by 3 points or more, biggest first
  recommendation: { idea_id: string; rationale: string };
  provider: ProviderId | null;
  model: string;
  demo: boolean;
  created_at: string;
}

// ---------- Stage 7: output ----------

export interface Winner {
  idea_id: string;
  decision: "accepted" | "override";
  reason: string; // required when overriding the panel
  baseline_id: string | null; // the baseline design printed next to it
  decided_at: string;
}

// ---------- The session ----------

export interface TankEvent {
  at: string;
  type: string;
  detail?: unknown;
}

export interface TankSession {
  id: string;
  kind: "tank";
  version: typeof TANK_VERSION;
  created_at: string;
  updated_at: string;
  mode: "live" | "demo"; // demo = scripted sample outputs for every model lane
  example: boolean; // the example brief was loaded
  answers: BriefAnswers;
  brief: Brief | null; // set when Stage 1 is confirmed
  play: { cards: Provocation[]; personas: Persona[]; deals: number; wildcards: number };
  runs: GenRun[];
  ideas: Idea[];
  novelty: NoveltyState | null;
  panel: PanelState | null;
  winner: Winner | null;
  events: TankEvent[];
  prompt_versions_used: Record<string, string>;
}

// ---------- Small helpers shared by every stage ----------

export const ideaById = (s: TankSession, id: string | null | undefined) => s.ideas.find((i) => i.id === id) ?? null;
export const baselineIdeas = (s: TankSession) => s.ideas.filter((i) => i.set === "baseline");
/** Platform ideas as generated in Stage 3 (not the ones grown later in the tree). */
export const platformIdeas = (s: TankSession) => s.ideas.filter((i) => i.set === "platform" && i.op === "generate");
/** Ideas grown in the Idea Tree by iterate, mutate or merge. */
export const grownIdeas = (s: TankSession) => s.ideas.filter((i) => i.op !== "generate");
export const treeIdeas = (s: TankSession) => s.ideas.filter((i) => i.planted);
export const shortlist = (s: TankSession) => s.ideas.filter((i) => i.shortlisted);
/** The text that is embedded for novelty scoring. */
export const ideaText = (i: IdeaContent) => `${i.name}. ${i.pitch} ${i.description} Form: ${i.form}`;
