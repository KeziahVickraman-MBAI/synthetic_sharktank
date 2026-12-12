// The data contract for the seven-stage "Deep Tank" journey (see documentation/BUILD.md).
// Pure types and zod schemas: safe to import from server code, browser code and tests.
// The "...Output" schemas are what we ask a model to return. They use only required,
// simple fields so the same schema works for Claude, GLM and Kimi.
import { z } from "zod";
import type { Industry } from "../../../config/tank/industries";
import { DEFAULT_OPEN_MODEL, isOpenModel, type OpenModelId } from "../../../config/tank/openModels";
import type { DesignReview } from "./designReview";

export const TANK_VERSION = 1 as const;

// ---------- Models (Stage 3) ----------

export const PROVIDERS = [
  { id: "claude", label: "Claude", vendor: "Anthropic", letter: "C", shape: "circle" },
  { id: "glm", label: "GLM", vendor: "Z.ai via Hugging Face", letter: "Z", shape: "square" },
  { id: "kimi", label: "Kimi", vendor: "Moonshot via Hugging Face", letter: "K", shape: "triangle" },
] as const;
export type ProviderId = (typeof PROVIDERS)[number]["id"];
export const PROVIDER_IDS = PROVIDERS.map((p) => p.id) as ProviderId[];
export type ProviderInfo = { id: string; label: string; vendor: string; letter: string; shape: "circle" | "square" | "triangle" };
/**
 * Sessions saved before the lanes were Claude, GLM and Kimi can still name "gpt" (the OpenAI lane
 * that was dropped) or another lane this version does not know. They stay readable under this entry.
 */
export const LEGACY_PROVIDER: Readonly<Record<string, ProviderInfo>> = {
  gpt: { id: "gpt", label: "GPT (earlier run)", vendor: "OpenAI, no longer a lane", letter: "G", shape: "square" },
};
/**
 * Every model the "Ask an AI yourself" box can call: the three idea lanes plus GPT (OpenAI). GPT is
 * NOT an idea lane; it only answers that comparison.
 */
export const ASK_MODELS = ["claude", "gpt", "glm", "kimi"] as const;
export type AskModelId = (typeof ASK_MODELS)[number];
export const isAskModel = (v: unknown): v is AskModelId => typeof v === "string" && (ASK_MODELS as readonly string[]).includes(v);
export const askModelLabel = (m: AskModelId) => (m === "gpt" ? "GPT" : providerInfo(m).label);
export const isProviderId = (v: unknown): v is ProviderId => typeof v === "string" && (PROVIDER_IDS as string[]).includes(v);
/** A lane's name, letter and shape. Never throws: an id from an older session gets a readable stand-in. */
export const providerInfo = (id: ProviderId | string | null | undefined): ProviderInfo =>
  PROVIDERS.find((p) => p.id === id) ?? LEGACY_PROVIDER[String(id)] ?? { id: String(id ?? "unknown"), label: id ? `${id} (earlier run)` : "Unknown model", vendor: "", letter: String(id ?? "?").charAt(0).toUpperCase() || "?", shape: "square" };

/** What /api/tank/status reports for each model lane. Never includes keys. */
export interface ProviderStatus {
  id: ProviderId;
  label: string;
  model: string; // the model id that would be called
  live: boolean; // a key is set (or the local server answers) and MOCK_AI is not true
  note: string; // plain-English state, e.g. "Add HF_TOKEN to .env.local"
}

/** The same, for a model the "Ask an AI yourself" box can call (GPT included). */
export type AskModelStatus = Omit<ProviderStatus, "id"> & { id: AskModelId };

export interface BackendHealth {
  ok: boolean;
  embed_engine: string | null; // e.g. "bge-small-en-v1.5"; null when the model could not load
  cad_engine: string | null; // e.g. "manifold3d 3.2.1"
}

export interface TankStatus {
  providers: ProviderStatus[];
  /** The "Ask an AI yourself" models: the lanes plus GPT. */
  ask_models?: AskModelStatus[];
  live_count: number;
  forced_demo: boolean; // MOCK_AI=true
  backend: BackendHealth | null; // null = the Python service is not running
  /** When the backend is down and the reason is known (e.g. the online engine is paused), in words for the user. */
  backend_note?: string | null;
  /** False on a host where server instances do not share a disk: the browser then carries the session. */
  shared_storage?: boolean;
}

// ---------- Stage 1: guided ideation ----------

export const BRIEF_FIELDS = ["target_user", "problem", "context", "constraints", "budget"] as const;
export type BriefField = (typeof BRIEF_FIELDS)[number];
export type BriefAnswers = Record<BriefField, string>;
export const EMPTY_ANSWERS: BriefAnswers = { target_user: "", problem: "", context: "", constraints: "", budget: "" };

/** The optional product profile: ten product-specific questions (AI Electronics Product Questionnaire), all optional. */
export const PROFILE_FIELDS = ["trend_gap", "why_physical", "user_task", "ai_split", "build_route", "ai_cost", "after_sale", "price_model", "data_rules", "proof_test"] as const;
export type ProfileField = (typeof PROFILE_FIELDS)[number];
export type ProfileAnswers = Record<ProfileField, string>;
export const EMPTY_PROFILE: ProfileAnswers = Object.fromEntries(PROFILE_FIELDS.map((f) => [f, ""])) as ProfileAnswers;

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
  /** The product profile answers that were filled in (empty ones left out). Missing on briefs made before the profile existed. */
  profile?: Partial<ProfileAnswers>;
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
  /** Sessions saved when GLM and Kimi shared one "open" lane only (read by normalizeLegacySession). No longer written. */
  open_model?: OpenModelId | null;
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
  /** Stage 3 (Ideas): the id of the industry (kind of AI-native device) this idea was made for (config/tank/industries.ts). */
  industry?: string | null;
  /** Stage 4b: the idea rewritten into the six shelf fields (prompts/tank_normalise), for comparison with real products. */
  shelf_fields?: ShelfFields | null;
  /** textHash(ideaText) of the version the shelf fields were written for: a reworked idea is described again. */
  shelf_fields_hash?: string | null;
  /** Stage 3 (Ideas): the versions this idea had before "Augment with AI" replaced them, oldest first. */
  earlier?: IdeaVersion[];
}

/** One earlier version of an idea, kept when "Augment with AI" writes a new one in its place. */
export interface IdeaVersion extends IdeaContent {
  provider: ProviderId;
  model: string;
  /** The instruction that produced this version (null for the first version, or an augment with no instruction). */
  instruction: string | null;
  replaced_at: string;
  /** Where the rework that replaced this version came from (src/lib/tank/rework.ts). Missing = an Ideas augment. */
  reworked_from?: "ideas" | "prototype" | "sharks";
  /** The scores this version had at that checkpoint, so the trail shows whether the rework paid off. */
  scores?: Record<string, number> | null;
  /** A Sharks rework: the Sharks whose suggestion the next version applied, so they judge it against their own last scores. */
  applied?: string[];
}

/** What "Augment with AI" asks a model for: the improved idea, and one sentence on what changed. */
export const AugmentIdeaOutput = z.object({
  ...ideaFields,
  analogy: z.string().describe("the distant analogy the idea is built on, kept or updated"),
  change: z.string().describe("one sentence: what is better than the earlier version and why"),
});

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
  /** Usability, practicality and aesthetics scores (src/lib/tank/designReview.ts). Out of date when its hash differs. */
  review?: DesignReview | null;
}

/** POST /api/tank/cad/build response. */
export interface CadBuild {
  hash: string;
  stl_b64: string; // binary STL, base64
  scad: string; // equivalent OpenSCAD source with customizer sliders
  report: PrintReport;
}

/** One piece of a model taken apart for the viewer (never printed): see cad.view_pieces in the backend. */
export interface CadPiece {
  part: number; // index of the part in the program
  copy: number; // which lump of that part (each copy of a repeated part)
  inlay: boolean; // the solid an opening removed, shown filled (a light pipe, a screen, a grille)
  volume: number; // mm3
  stl_b64: string; // binary STL, base64, in the same frame as the printed mesh
}
export interface CadParts {
  hash: string;
  pieces: CadPiece[];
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
/** One model's side of "Compare GLM and Kimi". */
export interface OpenCompareRun {
  model: OpenModelId; // "glm" | "kimi", the same ids as their lanes
  model_id: string; // the Hugging Face model id that answered ("demo" in a sample run)
  ideas: { name: string; pitch: string; industry: string }[];
  n: number;
  diversity: number | null; // mean pairwise cosine distance inside the model's own ideas (higher = more varied)
  mean_dist: number | null; // mean distance from the centre of the obvious answers
  mean_index: number | null; // mean novelty index 0-100, on the same yardstick as the board
  failed: number; // jobs that did not come back
  error: string | null; // the first failure, in plain words
}
/** GLM and Kimi given the same jobs (same brief, industries, what-if and forced analogies) at the same temperature. */
export interface OpenCompare {
  at: string;
  engine: string; // the embedding that measured both sides
  demo: boolean;
  temperature: number;
  industries: { id: string; name: string }[];
  jobs: number; // prompt jobs each model was given
  baseline_n: number; // obvious answers used as the yardstick (0 = no yardstick yet)
  runs: OpenCompareRun[];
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
  /** How many plain chat answers (session.plain_chat) joined the baseline ideas in the yardstick. Missing = none. */
  plain_in_baseline?: number;
  /** Your ideas against everything the AI chat said (plain chat + the owner's asks). Null when there is nothing to compare. */
  vs_chat?: ChatComparison | null;
  /** Which plain chat and asks this measurement used (ask.ts chatKey): a different key means measure again. */
  chat_key?: string;
}

/** Your ideas against the AI chat answers, by cosine distance (0 = same meaning). */
export interface ChatComparison {
  n_ideas: number;
  n_chat: number;
  /** Mean distance from each of your ideas to its nearest AI chat answer. */
  ideas_to_chat: number;
  /** Mean distance from each AI chat answer to its nearest other chat answer: how far apart chat answers are anyway. Null with one answer. */
  chat_to_chat: number | null;
  /** Mean pairwise distance inside your ideas, and inside the chat answers (null with fewer than two). */
  spread_ideas: number | null;
  spread_chat: number | null;
  /** By idea id: the distance to the nearest chat answer. */
  nearest: Record<string, number>;
}

// ---------- Stage 4b: the product shelf (novelty against real products) ----------

/** The six fixed fields every idea and every shelf product is rewritten into, so they are compared by function, not wording. */
export const SHELF_FIELDS = ["where_it_lives", "form", "input", "output", "ai_job", "revenue"] as const;
export type ShelfField = (typeof SHELF_FIELDS)[number];
export type ShelfFields = Record<ShelfField, string>;
export const SHELF_FIELD_LABELS: Record<ShelfField, string> = {
  where_it_lives: "Where it lives",
  form: "Form",
  input: "How information goes in",
  output: "How information comes back",
  ai_job: "What job the AI does",
  revenue: "How it makes money",
};

/** A real product on sale (or recently withdrawn), hand-checked against its source. */
export interface ShelfProduct {
  id: string;
  industry: string; // config/tank/industries.ts id
  name: string;
  maker: string;
  price: string; // as found, with currency and where, e.g. "US$179 (plaud.ai)"
  /** exited = no longer sold; acquired = bought by a larger firm but still sold under it. */
  status: "on_sale" | "exited" | "acquired";
  /** For an exited or acquired product: what happened, in one line. */
  exit_note?: string;
  what_it_does: string;
  /** What needs a paid plan, if anything. */
  subscription?: string;
  fields: ShelfFields;
  sources: { label: string; url: string }[];
  checked_on: string; // YYYY-MM-DD
}

/** How close one field of an idea is to the same field of a product. */
export type FieldMatch = "same" | "close" | "different";

export interface ShelfPoint {
  /** False when the idea's industry has no shelf yet: no number is shown, only the fallback label. */
  covered: boolean;
  nearest: string | null; // shelf product id
  dist: number | null; // combined distance to the nearest product (mean of the six field distances)
  index: number | null; // 0-100, scaled against the typical distance between neighbouring shelf products
  fields: Record<ShelfField, { dist: number; match: FieldMatch }> | null;
  /** The next-nearest products after `nearest`, closest first (up to two), to show near-ties honestly. */
  runners_up?: { id: string; dist: number }[];
  /** Set when the Contrarian Shark names a product the idea resembles that is not on the shelf. */
  shelf_incomplete?: string | null;
}

export interface ShelfState {
  engine: string;
  computed_at: string;
  /** Typical combined distance from a shelf product to its nearest product by another maker: the yardstick. */
  reference: number;
  /** The same, per field: the yardstick for "same / close / different". */
  field_reference: Record<ShelfField, number>;
  points: Record<string, ShelfPoint>; // by idea id
  /** Set when the numbers were not measured in this session but copied from a dated measurement (sample run, engine off). */
  measured_on?: string | null;
}

// ---------- Stage 6: Shark panel ----------

// The three lenses of design thinking, in the order the panel scores and shows them (DVF).
export const LENSES = [
  { id: "desirability", label: "Desirability", framework: "Design thinking", question: "Do people want it?" },
  { id: "viability", label: "Viability", framework: "Design thinking", question: "Does the money work?" },
  { id: "feasibility", label: "Feasibility", framework: "Design thinking", question: "Can it be made, and does it do what it says?" },
] as const;
export type LensId = (typeof LENSES)[number]["id"];
export const LENS_IDS = LENSES.map((l) => l.id) as LensId[];
export const LENS_MAX = 10;
export const TOTAL_MAX = LENS_IDS.length * LENS_MAX; // 30

const score = (what: string) => z.number().int().describe(`${what}: whole number from 1 (very weak) to 10 (outstanding)`);
export const SharkEvalOutput = z.object({
  evaluations: z.array(
    z.object({
      option: z.number().int().describe("the option number, exactly as given"),
      desirability: score("desirability"),
      desirability_why: z.string().describe("one sentence"),
      viability: score("viability"),
      viability_why: z.string().describe("one sentence"),
      feasibility: score("feasibility"),
      feasibility_why: z.string().describe("one sentence"),
      generic_penalty: z.number().int().describe("Contrarian Shark only: 0 to 10 points taken off for being generic or close to the baseline. Every other Shark gives 0."),
      stance: z.enum(["in", "out"]),
      verdict: z.string().describe("two sentences in the Shark's own voice"),
      question: z.string().describe("one tough question the seller must answer"),
      suggestion: z.string().describe("one concrete change to the product that would raise your lowest score by 2 or more, starting with a verb"),
    }),
  ),
});
export const RecommendationOutput = z.object({ rationale: z.string().describe("one short paragraph") });

// Panels stored before the move to three lenses also carry market_need and novelty scores, a
// Drucker source and a Boden level. Those extra fields are ignored: read a stored panel through
// readPanel() in panel.ts, which re-ranks it on the three lenses.
export interface SharkEvaluation {
  shark_id: string;
  idea_id: string;
  scores: Record<LensId, number>; // 1-10
  why: Record<LensId, string>;
  generic_penalty: number; // 0-10, Contrarian only
  stance: "in" | "out";
  verdict: string;
  question: string;
  /** What would raise this Shark's lowest score: one concrete change (tank_shark 2.2). Missing on older panels. */
  suggestion?: string;
}
export interface PanelRank {
  idea_id: string;
  lens: Record<LensId, number>; // average across Sharks, 1 decimal
  subtotal: number; // sum of the three lens averages, out of 30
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
/** The three call-outs under the ranking. Worked out in code (panelCallouts in panel.ts), never by a model. */
export const CALLOUT_IDS = ["most_novel", "most_practical", "most_integrated"] as const;
export type CalloutId = (typeof CALLOUT_IDS)[number];
export interface PanelCallout {
  id: CalloutId;
  idea_id: string;
  /** most_novel: the measured novelty index (0-100). most_practical: the average of feasibility and viability (1-10). most_integrated: the idea's lowest lens average (1-10). */
  value: number;
}
export interface PanelState {
  option_ids: string[]; // the ideas judged, in the order the Sharks saw them
  control_id: string | null; // the baseline idea included as a control, if any
  evaluations: SharkEvaluation[];
  ranking: PanelRank[]; // best first
  splits: PanelSplit[]; // where the Sharks disagree by 3 points or more, biggest first
  callouts: PanelCallout[]; // most novel, most practical, most integrated (most novel is missing when nothing is measured)
  lens_count: number; // 3. Missing on panels stored before the move to three lenses.
  recommendation: { idea_id: string; rationale: string };
  provider: ProviderId | null;
  model: string;
  demo: boolean;
  /** Sharks whose live reply failed the checks twice and who fell back to their sample verdict. */
  sample_sharks?: string[];
  /** The recommendation paragraph was written by code because the model ran out of time or failed. */
  sample_recommendation?: boolean;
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

// ---------- Ideas page: "Ask an AI yourself" ----------

/** One answer to a plain question, placed on the two-axis chart. x and y are null when it could not be measured. */
export interface AskIdea {
  name: string;
  pitch: string;
  description: string;
  form: string;
  /** Distance from what any AI suggests (novelty index, 0-100), on this session's yardstick. */
  x: number | null;
  /** Distance from the closest real product (shelf index, 0-100). */
  y: number | null;
  /** The closest shelf product's id. */
  nearest: string | null;
}

export interface AskRun {
  id: string;
  at: string;
  model: AskModelId;
  /** The model id that answered ("demo" in a sample run). */
  served_model: string;
  question: string;
  demo: boolean;
  /** Which "what any AI suggests" ideas the across axis used (ask.ts baselineKey). */
  baseline_key: string;
  /** The embedding engine the answers were placed with; null when they could not be placed. */
  engine: string | null;
  /** Copied from a dated measurement because the engine was off (sample runs only). */
  measured_on?: string | null;
  /** Why the answers have no position, in words; null when placed. */
  note: string | null;
  ideas: AskIdea[];
}

/** The plain chat answer kept for the idea board (src/lib/tank/ideaBoard.ts offLimits). */
export interface PlainChat {
  question: string;
  provider: ProviderId;
  model: string;
  demo: boolean;
  at: string;
  ideas: { name: string; pitch: string; form: string; description?: string }[];
}

export interface TankSession {
  /** Original run preserved when trying another what-if. */
  exploration_parent?: string;
  id: string;
  kind: "tank";
  version: typeof TANK_VERSION;
  created_at: string;
  updated_at: string;
  mode: "live" | "demo"; // demo = scripted sample outputs for every model lane
  example: boolean; // the example brief was loaded
  answers: BriefAnswers;
  /** Stage 1: the optional product profile. Missing on sessions made before it existed. */
  profile?: ProfileAnswers;
  brief: Brief | null; // set when Stage 1 is confirmed
  play: { cards: Provocation[]; personas: Persona[]; deals: number; wildcards: number };
  runs: GenRun[];
  ideas: Idea[];
  novelty: NoveltyState | null;
  /** Stage 4b: novelty against real products (src/lib/tank/shelf.ts). Missing until measured. */
  shelf?: ShelfState | null;
  panel: PanelState | null;
  winner: Winner | null;
  events: TankEvent[];
  prompt_versions_used: Record<string, string>;
  /** Stage 3 (Ideas): the ids of the four areas of home life on screen now. Missing until ideas are first made. */
  industries?: string[];
  /** Stage 3 (Ideas): every area shown so far, in order, so a shuffle brings in new ones first. */
  industries_seen?: string[];
  /** Stage 3 (Ideas): industries the owner typed in, kept so every screen can name them (config/tank/industries.ts makeCustomIndustry). */
  custom_industries?: Industry[];
  /** Sessions saved when GLM and Kimi shared one "open" lane only: which of them it used. No longer written. */
  open_model?: OpenModelId;
  /** "Compare GLM and Kimi": the two lanes on the same brief, side by side (src/lib/tank/openCompare.ts). */
  open_compare?: OpenCompare | null;
  /** Ideas page, "Ask an AI yourself": plain questions to one model, placed on the shelf chart. Newest last. Not on the board. */
  ask?: AskRun[] | null;
  /**
   * Stage 3 (Ideas): what a model says to the plain question from the brief (the same prompt as the
   * "Try a direct AI chat" box), asked once per brief. The board's ideas are told to stay away from it.
   */
  plain_chat?: PlainChat | null;
  /**
   * Stage 3 (Ideas): ideas that left the board (shuffled away, or their industry removed), kept so
   * "Your choices" can put them back. Newest last, at most ARCHIVE_MAX (src/lib/tank/ideaBoard.ts).
   */
  ideas_archive?: ArchivedIdea[];
}

/** An idea that left the board, as it was then (without its 3D model, which is made again if needed). */
export interface ArchivedIdea {
  idea: Idea;
  removed_at: string;
  why: "shuffle_ideas" | "shuffle_industries" | "remove_industry" | "made_room";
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
/** Stage 3 (Ideas): the ideas made for one industry (kind of AI-native device), and that industry's "obvious answer". */
export const industryIdeas = (s: TankSession, industry: string) => s.ideas.filter((i) => i.industry === industry && i.set === "platform");
export const obviousIdea = (s: TankSession, industry: string) => s.ideas.find((i) => i.industry === industry && i.set === "baseline") ?? null;
/** The text that is embedded for novelty scoring. */
export const ideaText = (i: IdeaContent) => `${i.name}. ${i.pitch} ${i.description} Form: ${i.form}`;

// ---------- Sessions saved by earlier versions ----------

/**
 * Sessions saved when GLM and Kimi shared one "open" lane: rewrite that lane as the model that
 * actually answered (idea.open_model, else the session's choice, else GLM), everywhere a lane is
 * stored. "gpt" (the dropped OpenAI lane) is kept as it is: providerInfo() shows it as an earlier
 * run. Changes the session in place and returns it. Safe to run on any session, any number of times.
 */
export function normalizeLegacySession<S extends TankSession>(s: S): S {
  const sessionModel: OpenModelId = isOpenModel(s.open_model) ? s.open_model : DEFAULT_OPEN_MODEL;
  const lane = (p: unknown, own?: unknown): ProviderId => (p === "open" ? (isOpenModel(own) ? own : sessionModel) : (p as ProviderId));
  const fixIdea = (i: Idea | null | undefined) => {
    if (!i) return;
    i.provider = lane(i.provider, i.open_model);
    if (i.model3d) i.model3d.provider = i.model3d.provider === null ? null : lane(i.model3d.provider, i.open_model);
    for (const v of i.earlier ?? []) v.provider = lane(v.provider, (v as { open_model?: unknown }).open_model ?? i.open_model);
  };
  for (const i of s.ideas ?? []) fixIdea(i);
  for (const a of s.ideas_archive ?? []) fixIdea(a?.idea);
  for (const r of s.runs ?? []) r.provider = lane(r.provider);
  if (s.panel) s.panel.provider = s.panel.provider === null ? null : lane(s.panel.provider);
  if (s.novelty) {
    // Per-lane statistics from the "open" lane belong to the model that lane used; a lane that is
    // already there keeps its own (it cannot be in both).
    const seen = new Set<string>();
    s.novelty.models = (s.novelty.models ?? [])
      .map((m) => ({ ...m, provider: lane(m.provider) }))
      .filter((m) => (seen.has(m.provider) ? false : (seen.add(m.provider), true)));
    s.novelty.disagreement = (s.novelty.disagreement ?? []).map((d) => ({ ...d, a: lane(d.a), b: lane(d.b) })).filter((d) => d.a !== d.b);
  }
  return s;
}
