// Stage 6: the Shark personas, loaded from the knowledge graph in config/tank/shark-graph.json.
// Nothing about a persona is written here: expertise, investment style, past deals and pet hates
// are all found by walking the graph's edges out from the Shark's node.
// The Sharks are cartoon characters. Each one's judging style is modelled on the public investing
// record of a real investor, and every deal and claim in the graph carries the URL it came from.
// Nothing a Shark says is a statement by the person it is modelled on.
// Pure: safe on the server, in the browser and in tests.
import * as graphFile from "../../../config/tank/shark-graph.json";
import { SHARK_DISCLAIMER, TANK_SHARKS } from "../../../config/tank/sharks";

// Each Shark's case book and judging rules (config/tank/shark-cases.json) sit beside the graph:
// the graph says who the Shark is, the case book says how it has judged products like these.
export { caseStats, loadCaseBook, recordText, relevantCases, sharkRecord, validateCaseBook, type SharkCase, type SharkRule } from "./sharkCases";

export const NODE_TYPES = ["shark", "expertise", "investment_style", "past_deal", "pet_hate"] as const;
export type NodeType = (typeof NODE_TYPES)[number];

export const NODE_TYPE_LABEL: Record<NodeType, { one: string; many: string }> = {
  shark: { one: "Shark", many: "Sharks" },
  expertise: { one: "Expertise", many: "Expertise" },
  investment_style: { one: "Investment style", many: "Investment style" },
  past_deal: { one: "Deal on the record", many: "Deals on the record" },
  pet_hate: { one: "Pet hate", many: "Pet hates" },
};

/** The relations the persona builder walks. The graph file declares the same names, with their end types. */
export const REL = {
  HAS_EXPERTISE: "HAS_EXPERTISE",
  INVESTS_LIKE: "INVESTS_LIKE",
  MADE_DEAL: "MADE_DEAL",
  HATES: "HATES",
  TAUGHT: "TAUGHT",
  USED: "USED",
  SHAPED: "SHAPED",
  CLASHES_WITH: "CLASHES_WITH",
} as const;
export type Relation = (typeof REL)[keyof typeof REL];

interface NodeBase {
  id: string;
  label: string;
}
export interface SharkNode extends NodeBase {
  type: "shark";
  role: string;
  contrarian: boolean;
  /** The real investors whose public record this cartoon judge is modelled on. */
  modelled_on: string[];
  focus: string;
  voice: string;
  signature: string;
}
/** Every claim-like node says where it was read. */
interface Sourced {
  source: string; // URL
  also_source?: string; // a second URL, when the node draws on two pages
}
export interface ExpertiseNode extends NodeBase, Sourced {
  type: "expertise";
  detail: string;
}
export interface StyleNode extends NodeBase, Sourced {
  type: "investment_style";
  decides_by: string;
  wont_fund: string;
}
/** What the modelled investor did with a deal. It sits on the MADE_DEAL edge, because one deal can be backed by one Shark and passed on by another. */
export const DEAL_STANCES = ["backed", "passed", "offer_declined", "lost_out"] as const;
export type DealStance = (typeof DEAL_STANCES)[number];
export interface DealNode extends NodeBase, Sourced {
  type: "past_deal";
  when: string; // a year or a season, as the source gives it
  product: string;
  what_happened: string;
  lesson: string; // this project's reading of the deal, not something the investor said
}
export interface HateNode extends NodeBase, Sourced {
  type: "pet_hate";
  detail: string;
}
export type GraphNode = SharkNode | ExpertiseNode | StyleNode | DealNode | HateNode;

export interface GraphEdge {
  from: string;
  to: string;
  rel: Relation;
  note?: string; // CLASHES_WITH: what the two Sharks disagree over
  stance?: DealStance; // MADE_DEAL: what the modelled investor did
}

export interface SharkGraph {
  meta: {
    title: string;
    version: string;
    grounded: true;
    disclaimer: string;
    note: string;
    researched: string;
    node_types: Record<string, string>;
    relations: Record<string, { from: NodeType; to: NodeType; meaning: string }>;
  };
  nodes: GraphNode[];
  edges: GraphEdge[];
}

// ---------- validation ----------

/** The text fields every node of a type must carry. */
const REQUIRED: Record<NodeType, string[]> = {
  shark: ["role", "focus", "voice", "signature"],
  expertise: ["detail"],
  investment_style: ["decides_by", "wont_fund"],
  past_deal: ["when", "product", "what_happened", "lesson"],
  pet_hate: ["detail"],
};

/** How many of each kind a Shark must be linked to: [relation, node type, at least, at most]. */
const PERSONA_SHAPE: [Relation, NodeType, number, number][] = [
  [REL.HAS_EXPERTISE, "expertise", 2, 4],
  [REL.INVESTS_LIKE, "investment_style", 1, 3],
  [REL.MADE_DEAL, "past_deal", 6, 10],
  [REL.HATES, "pet_hate", 2, 4],
];
/** The node types that make a claim about a real person, so must say where it was read. */
const SOURCED: NodeType[] = ["expertise", "investment_style", "past_deal", "pet_hate"];
export const isSourceUrl = (v: unknown): v is string => typeof v === "string" && /^https:\/\/[^\s/]+\.[^\s/]+\/\S*$/.test(v);

const isText = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * Every problem with a graph, in plain words. An empty list means the graph is sound:
 * every edge joins two nodes that exist, with the types its relation allows, every Shark on the
 * roster has expertise, an investment style, deals and pet hates, and every claim has a source URL.
 */
export function validateGraph(raw: unknown): string[] {
  const problems: string[] = [];
  if (!isRecord(raw) || !Array.isArray(raw.nodes) || !Array.isArray(raw.edges) || !isRecord(raw.meta)) return ["The graph needs meta, a list of nodes and a list of edges."];
  const meta = raw.meta;
  if (meta.grounded !== true) problems.push("The graph must be marked as grounded in the public record: meta.grounded must be true.");
  if (meta.disclaimer !== SHARK_DISCLAIMER) problems.push("meta.disclaimer must be the panel's disclaimer line, word for word.");
  const relations = isRecord(meta.relations) ? (meta.relations as Record<string, { from?: unknown; to?: unknown }>) : {};
  for (const rel of Object.values(REL)) if (!relations[rel]) problems.push(`meta.relations does not declare ${rel}.`);

  const byId = new Map<string, Record<string, unknown>>();
  for (const n of raw.nodes as unknown[]) {
    if (!isRecord(n) || !isText(n.id)) {
      problems.push("A node has no id.");
      continue;
    }
    if (byId.has(n.id)) problems.push(`Two nodes share the id "${n.id}".`);
    byId.set(n.id, n);
    if (!(NODE_TYPES as readonly string[]).includes(String(n.type))) {
      problems.push(`Node "${n.id}" has an unknown type "${String(n.type)}".`);
      continue;
    }
    if (!isText(n.label)) problems.push(`Node "${n.id}" has no label.`);
    for (const field of REQUIRED[n.type as NodeType]) if (!isText(n[field])) problems.push(`Node "${n.id}" (${String(n.type)}) is missing "${field}".`);
    if (n.type === "shark" && typeof n.contrarian !== "boolean") problems.push(`Shark "${n.id}" must say whether it is the Contrarian.`);
    if (n.type === "shark" && !(Array.isArray(n.modelled_on) && n.modelled_on.length && n.modelled_on.every(isText))) problems.push(`Shark "${n.id}" must name who it is modelled on.`);
    if (SOURCED.includes(n.type as NodeType)) {
      if (!isSourceUrl(n.source)) problems.push(`Node "${n.id}" (${String(n.type)}) has no source URL.`);
      if (n.also_source !== undefined && !isSourceUrl(n.also_source)) problems.push(`Node "${n.id}" has a second source that is not a URL.`);
    }
  }

  const seen = new Set<string>();
  const linked = new Set<string>();
  for (const e of raw.edges as unknown[]) {
    if (!isRecord(e) || !isText(e.from) || !isText(e.to) || !isText(e.rel)) {
      problems.push("An edge is missing from, to or rel.");
      continue;
    }
    const where = `${e.from} -${e.rel}-> ${e.to}`;
    const a = byId.get(e.from);
    const b = byId.get(e.to);
    if (!a) problems.push(`Edge ${where} starts at a node that does not exist.`);
    if (!b) problems.push(`Edge ${where} points at a node that does not exist.`);
    const rule = relations[e.rel];
    if (!rule) problems.push(`Edge ${where} uses a relation the graph does not declare.`);
    else if (a && b && (a.type !== rule.from || b.type !== rule.to)) problems.push(`Edge ${where} must join a ${String(rule.from)} to a ${String(rule.to)}.`);
    if (e.rel === REL.CLASHES_WITH && !isText(e.note)) problems.push(`Edge ${where} needs a note saying what the two Sharks disagree over.`);
    if (e.rel === REL.MADE_DEAL && !(DEAL_STANCES as readonly string[]).includes(String(e.stance))) problems.push(`Edge ${where} needs a stance: ${DEAL_STANCES.join(", ")}.`);
    if (e.from === e.to) problems.push(`Edge ${where} joins a node to itself.`);
    if (seen.has(where)) problems.push(`Edge ${where} appears twice.`);
    seen.add(where);
    linked.add(e.from).add(e.to);
  }
  for (const [id, n] of byId) if (n.type !== "shark" && !linked.has(id)) problems.push(`Node "${id}" is not joined to anything.`);

  // The Sharks in the graph must be the Sharks on the roster, and each needs a whole persona.
  const sharkNodes = [...byId.values()].filter((n) => n.type === "shark");
  for (const n of sharkNodes) if (!TANK_SHARKS.some((s) => s.id === n.id)) problems.push(`Shark "${String(n.id)}" is in the graph but not on the roster.`);
  for (const s of TANK_SHARKS) {
    const n = byId.get(s.id);
    if (!n || n.type !== "shark") {
      problems.push(`${s.name} is on the roster but has no shark node in the graph.`);
      continue;
    }
    if (n.label !== s.name || n.role !== s.role || n.contrarian !== s.contrarian) problems.push(`${s.name}'s name, role or Contrarian flag in the graph does not match the roster.`);
    if (JSON.stringify(n.modelled_on) !== JSON.stringify(s.modelled_on)) problems.push(`Who ${s.name} is modelled on in the graph does not match the roster.`);
    for (const [rel, type, min, max] of PERSONA_SHAPE) {
      const count = (raw.edges as unknown[]).filter((e) => isRecord(e) && e.from === s.id && e.rel === rel && byId.get(String(e.to))?.type === type).length;
      if (count < min || count > max) problems.push(`${s.name} has ${count} ${NODE_TYPE_LABEL[type].many.toLowerCase()} (${rel}); needs ${min === max ? min : `${min} to ${max}`}.`);
    }
  }
  if (sharkNodes.filter((n) => n.contrarian === true).length !== 1) problems.push("Exactly one Shark must be the Contrarian.");
  return problems;
}

/** Check a graph and return it typed, or throw with every problem listed. */
export function parseGraph(raw: unknown): SharkGraph {
  const problems = validateGraph(raw);
  if (problems.length) throw new Error(`The Shark knowledge graph is not valid:\n- ${problems.join("\n- ")}`);
  return raw as SharkGraph;
}

// The JSON arrives as the object itself (plain CommonJS, as in the test harness) or wrapped as a
// module with a default export (bundlers): accept both.
const FILE: unknown = (graphFile as { default?: unknown }).default ?? graphFile;
let loaded: SharkGraph | null = null;

/** The panel's knowledge graph, checked once on first use. */
export function loadGraph(): SharkGraph {
  return (loaded ??= parseGraph(FILE));
}

// ---------- walking the graph ----------

const nodeOf = (g: SharkGraph, id: string) => g.nodes.find((n) => n.id === id)!;
/** Nodes reached by following `rel` edges out of `id`, in the order the graph lists them. */
function outOf<T extends GraphNode>(g: SharkGraph, id: string, rel: Relation): T[] {
  return g.edges.filter((e) => e.from === id && e.rel === rel).map((e) => nodeOf(g, e.to) as T);
}
/** Nodes that have a `rel` edge pointing at `id`. */
function into<T extends GraphNode>(g: SharkGraph, id: string, rel: Relation): T[] {
  return g.edges.filter((e) => e.to === id && e.rel === rel).map((e) => nodeOf(g, e.from) as T);
}

export interface PersonaExpertise {
  id: string;
  label: string;
  detail: string;
  source: string;
  shared_with: string[]; // names of other Sharks joined to the same node
}
export interface PersonaStyle {
  id: string;
  label: string;
  decides_by: string;
  wont_fund: string;
  source: string;
  shaped_by: string[]; // labels of this Shark's deals that shaped the style
}
export interface PersonaDeal {
  id: string;
  label: string;
  when: string;
  product: string;
  stance: DealStance; // what the modelled investor did
  what_happened: string;
  lesson: string; // this project's reading, not the investor's words
  source: string;
  also_source: string | null;
  taught: string[]; // labels of the pet hates it taught
  used: string[]; // labels of the expertise it drew on
  shaped: string[]; // labels of the investment styles it shaped
  shared_with: string[];
}
export interface PersonaHate {
  id: string;
  label: string;
  detail: string;
  source: string;
  taught_by: string[]; // labels of this Shark's deals that taught it
  shared_with: string[];
}
export interface PersonaClash {
  with_id: string;
  with_name: string;
  note: string;
}
export interface SharkPersona {
  id: string;
  name: string;
  role: string;
  contrarian: boolean;
  modelled_on: string[];
  focus: string;
  voice: string;
  signature: string;
  expertise: PersonaExpertise[];
  styles: PersonaStyle[];
  deals: PersonaDeal[];
  pet_hates: PersonaHate[];
  clashes: PersonaClash[];
}

export const DEAL_STANCE_WORDS: Record<DealStance, string> = { backed: "backed it", passed: "passed", offer_declined: "made an offer that was turned down", lost_out: "made an offer and lost to another investor" };

/** A Shark's whole persona, built by walking the graph from its node. */
export function sharkPersona(id: string, graph: SharkGraph = loadGraph()): SharkPersona {
  const shark = graph.nodes.find((n): n is SharkNode => n.id === id && n.type === "shark");
  if (!shark) throw new Error(`There is no Shark "${id}" in the knowledge graph.`);
  const others = (nodeId: string, rel: Relation) => into<SharkNode>(graph, nodeId, rel).filter((s) => s.id !== id).map((s) => s.label);
  const deals = outOf<DealNode>(graph, id, REL.MADE_DEAL);
  const stanceOf = (dealId: string) => graph.edges.find((e) => e.from === id && e.to === dealId && e.rel === REL.MADE_DEAL)?.stance ?? "backed";
  const mine = new Set(deals.map((d) => d.id));
  const fromMyDeals = (nodeId: string, rel: Relation) => into<DealNode>(graph, nodeId, rel).filter((d) => mine.has(d.id)).map((d) => d.label);

  return {
    id: shark.id,
    name: shark.label,
    role: shark.role,
    contrarian: shark.contrarian,
    modelled_on: [...shark.modelled_on],
    focus: shark.focus,
    voice: shark.voice,
    signature: shark.signature,
    expertise: outOf<ExpertiseNode>(graph, id, REL.HAS_EXPERTISE).map((n) => ({ id: n.id, label: n.label, detail: n.detail, source: n.source, shared_with: others(n.id, REL.HAS_EXPERTISE) })),
    styles: outOf<StyleNode>(graph, id, REL.INVESTS_LIKE).map((n) => ({ id: n.id, label: n.label, decides_by: n.decides_by, wont_fund: n.wont_fund, source: n.source, shaped_by: fromMyDeals(n.id, REL.SHAPED) })),
    deals: deals.map((d) => ({
      id: d.id,
      label: d.label,
      when: d.when,
      product: d.product,
      stance: stanceOf(d.id),
      what_happened: d.what_happened,
      lesson: d.lesson,
      source: d.source,
      also_source: d.also_source ?? null,
      taught: outOf<HateNode>(graph, d.id, REL.TAUGHT).map((n) => n.label),
      used: outOf<ExpertiseNode>(graph, d.id, REL.USED).map((n) => n.label),
      shaped: outOf<StyleNode>(graph, d.id, REL.SHAPED).map((n) => n.label),
      shared_with: others(d.id, REL.MADE_DEAL),
    })),
    pet_hates: outOf<HateNode>(graph, id, REL.HATES).map((n) => ({ id: n.id, label: n.label, detail: n.detail, source: n.source, taught_by: fromMyDeals(n.id, REL.TAUGHT), shared_with: others(n.id, REL.HATES) })),
    // A clash is the same from either end, so follow the edge in both directions.
    clashes: graph.edges
      .filter((e) => e.rel === REL.CLASHES_WITH && (e.from === id || e.to === id))
      .map((e) => {
        const other = nodeOf(graph, e.from === id ? e.to : e.from);
        return { with_id: other.id, with_name: other.label, note: e.note ?? "" };
      }),
  };
}

/** All four personas, in roster order. */
export const allPersonas = (graph: SharkGraph = loadGraph()): SharkPersona[] => TANK_SHARKS.map((s) => sharkPersona(s.id, graph));

const lowerFirst = (t: string) => (t ? t[0].toLowerCase() + t.slice(1) : t);
const list = (items: string[]) => (items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);

const names = (p: Pick<SharkPersona, "modelled_on">) => list(p.modelled_on);

/** "Judging style modelled on the public investing record of Lori Greiner." */
export const modelledOn = (p: Pick<SharkPersona, "modelled_on">): string => `Judging style modelled on the public investing record of ${names(p)}.`;

/**
 * The persona as the text block the Shark prompt uses. Built from sharkPersona(), so it changes
 * when the graph does. It tells the model to judge in the style of the record, as the cartoon
 * character, and never to speak as the real person.
 */
export function personaText(id: string, graph: SharkGraph = loadGraph()): string {
  const p = sharkPersona(id, graph);
  const also = (shared: string[]) => (shared.length ? ` (${list(shared)} ${shared.length > 1 ? "share" : "shares"} this.)` : "");
  const who = names(p);
  return [
    `PROFILE OF ${p.name.toUpperCase()}, THE ${p.role.toUpperCase()}`,
    `${p.name} is a cartoon shark. ${modelledOn(p)}`,
    `Everything under "the public record" below is paraphrased from published sources about ${who}. Use it to decide what ${p.name} looks for and marks down. Speak only as ${p.name}: never say you are ${who}, never write in the first person as ${p.modelled_on.length > 1 ? "them" : "that person"}, and never invent a quote, a deal or a number for ${p.modelled_on.length > 1 ? "them" : "that person"}. To refer to the record, say "the record I am modelled on".`,
    `Looks at: ${p.focus}`,
    `${p.name}'s voice: ${p.voice}`,
    `${p.name}'s signature line: "${p.signature}"`,
    "",
    "The public record: what the modelled investor knows",
    ...p.expertise.map((e) => `- ${e.label}. ${e.detail}${also(e.shared_with)}`),
    "",
    "The public record: how the modelled investor decides",
    ...p.styles.map((s) => `- ${s.label}. Decides by: ${lowerFirst(s.decides_by)} Avoids: ${lowerFirst(s.wont_fund)}`),
    "",
    "The public record: deals (real and publicly reported; the reading after each one is this panel's own)",
    ...p.deals.map((d) => {
      const taught = d.taught.length ? ` It is behind the pet hate: ${list(d.taught.map(lowerFirst))}.` : "";
      return `- ${d.label} (${d.when}; ${who} ${DEAL_STANCE_WORDS[d.stance]}). ${d.product} ${d.what_happened} Reading: ${d.lesson}${taught}`;
    }),
    "",
    `Pet hates (${p.name} marks an idea down on sight for these, and says so):`,
    ...p.pet_hates.map((h) => `- ${h.label}. ${h.detail}${also(h.shared_with)}`),
    ...(p.clashes.length ? ["", "Usually clashes with:", ...p.clashes.map((c) => `- ${c.with_name}: ${c.note}`)] : []),
  ].join("\n");
}

/** Every source URL behind one Shark's persona, without repeats, in the order the persona lists them. */
export function personaSources(id: string, graph: SharkGraph = loadGraph()): string[] {
  const p = sharkPersona(id, graph);
  const urls = [...p.expertise, ...p.styles, ...p.deals, ...p.pet_hates].flatMap((n) => [n.source, "also_source" in n ? n.also_source : null]);
  return [...new Set(urls.filter((u): u is string => !!u))];
}

// ---------- the drawing ----------

export interface PersonaGraphNode {
  id: string;
  type: NodeType;
  label: string;
  /** "self" = the Shark, "own" = one of its nodes, "other" = another Shark it meets through a shared node or a clash. */
  ring: "self" | "own" | "other";
  shared: boolean; // an "own" node that another Shark is joined to as well
}
export interface PersonaGraph {
  nodes: PersonaGraphNode[];
  edges: GraphEdge[];
}

/** The part of the graph around one Shark: its own nodes, the links between them, and the Sharks it overlaps or clashes with. */
export function personaGraph(id: string, graph: SharkGraph = loadGraph()): PersonaGraph {
  const own = new Set(graph.edges.filter((e) => e.from === id && e.rel !== REL.CLASHES_WITH).map((e) => e.to));
  const keep = (e: GraphEdge) => (e.from === id || own.has(e.from)) && (e.to === id || own.has(e.to));
  const inner = graph.edges.filter((e) => e.rel !== REL.CLASHES_WITH && keep(e));
  // Other Sharks joined to one of this Shark's nodes, or clashing with it.
  const outer = graph.edges.filter((e) => (e.rel === REL.CLASHES_WITH && (e.from === id || e.to === id)) || (e.from !== id && own.has(e.to) && nodeOf(graph, e.from).type === "shark"));
  const otherIds = new Set(outer.map((e) => (e.from === id ? e.to : e.from)).filter((x) => x !== id && !own.has(x)));
  const sharedIds = new Set(outer.filter((e) => own.has(e.to)).map((e) => e.to));
  const nodes: PersonaGraphNode[] = graph.nodes
    .filter((n) => n.id === id || own.has(n.id) || otherIds.has(n.id))
    .map((n) => ({ id: n.id, type: n.type, label: n.label, ring: n.id === id ? "self" : own.has(n.id) ? "own" : "other", shared: sharedIds.has(n.id) }));
  return { nodes, edges: [...inner, ...outer] };
}

/** Counts for the "loaded from a graph" line on screen. */
export function graphStats(graph: SharkGraph = loadGraph()) {
  const byType = Object.fromEntries(NODE_TYPES.map((t) => [t, graph.nodes.filter((n) => n.type === t).length])) as Record<NodeType, number>;
  const shared = graph.nodes.filter((n) => n.type !== "shark" && new Set(graph.edges.filter((e) => e.to === n.id && nodeOf(graph, e.from).type === "shark").map((e) => e.from)).size > 1).length;
  const sources = new Set(graph.nodes.flatMap((n) => ("source" in n ? [n.source, n.also_source] : [])).filter(Boolean)).size;
  return { nodes: graph.nodes.length, edges: graph.edges.length, byType, shared, sources, grounded: graph.meta.grounded, disclaimer: graph.meta.disclaimer, note: graph.meta.note, researched: graph.meta.researched, version: graph.meta.version };
}
