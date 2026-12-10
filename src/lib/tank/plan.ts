// Stage 6 (Plan): the session as four Archify diagrams the owner can explore and download.
//   launch  the eight-week launch plan for the winning idea: phases, owners, gates (workflow)
//   weeks   the same plan on a calendar, starting next Monday (timeline)
//   map     the brief, the industries and every idea in them (tree)
//   log     everything that happened, in order (timeline)
// The plan itself (tasks, costs, gates, parts) is worked out in launchPlan.ts.
// Pure: builds the diagram descriptions only. src/lib/tank/archify.ts draws them.
import { industryIn } from "../../../config/tank/industries";
import { panelCallouts, readPanel } from "./panel";
import { sessionTimeline, type TimelineKind } from "./timeline";
import { launchPlan, planMoney, PLAN_LANES, type LaunchPlan, type PlanLane, type PlanTask } from "./launchPlan";
import { obviousIdea, industryIdeas, shortlist, type Idea, type TankSession } from "./types";

import type { PlanView } from "./planViews";
export { PLAN_VIEWS, isPlanView, type PlanView } from "./planViews";

type Diagram = { schema_version: number; diagram_type: "tree" | "timeline" | "workflow"; meta: Record<string, unknown> } & Record<string, unknown>;

// ---------- helpers ----------

const clip = (t: string, n: number) => {
  const s = (t || "").replace(/\s+/g, " ").trim();
  return s.length <= n ? s : `${s.slice(0, n - 1).replace(/[\s,;:.]+\S*$/, "")}…`;
};
// Workflow box labels fit about 13 characters: longer text goes in the sublabel or the explanation.
const meta = (s: TankSession, title: string, subtitle: string) => ({ title, subtitle: clip(subtitle, 160), locale: "en", output: "plan.html" });
const ideaOf = (s: TankSession, id: string | null | undefined) => (id ? (s.ideas.find((i) => i.id === id) ?? null) : null);
const noveltyOf = (s: TankSession, i: Idea) => s.novelty?.points[i.id]?.index ?? null;
/** Archify ids: letters, digits, underscore and dash, starting with a letter. */
const aid = (prefix: string, raw: string) => `${prefix}_${raw.replace(/[^A-Za-z0-9_-]/g, "_")}`;

/** The winning idea: the one the owner crowned, else the panel's pick, else the first kept idea. */
export function planWinner(s: TankSession): Idea | null {
  const panel = readPanel(s);
  return ideaOf(s, s.winner?.idea_id) ?? ideaOf(s, panel?.recommendation.idea_id) ?? ideaOf(s, panel?.ranking[0]?.idea_id) ?? shortlist(s)[0] ?? null;
}

// ---------- map: brief -> industries -> ideas ----------

export function ideaMapDiagram(s: TankSession): Diagram {
  const kept = new Set(shortlist(s).map((i) => i.id));
  const winner = planWinner(s);
  const nodes: Record<string, unknown>[] = [{ id: "brief", label: "Your brief", sublabel: clip(s.brief?.target_user ?? "", 60), emphasis: true }];
  const industries = s.industries ?? [];
  for (const indId of industries) {
    const ind = industryIn(s.custom_industries, indId);
    const nid = aid("ind", indId);
    nodes.push({ id: nid, label: ind?.name ?? indId, parent: "brief" });
    for (const idea of industryIdeas(s, indId)) {
      const n = noveltyOf(s, idea);
      const marks = [n === null ? "" : `novelty ${n}`, kept.has(idea.id) ? "kept" : "", winner?.id === idea.id ? "winner" : ""].filter(Boolean).join(" · ");
      nodes.push({ id: aid("idea", idea.id), label: idea.name, parent: nid, sublabel: marks || undefined, emphasis: kept.has(idea.id) || undefined });
    }
    const obvious = obviousIdea(s, indId);
    if (obvious) {
      const n = noveltyOf(s, obvious);
      nodes.push({ id: aid("obv", obvious.id), label: obvious.name, parent: nid, sublabel: `what any AI suggests${n === null ? "" : ` · novelty ${n}`}` });
    }
  }
  // Kept ideas from industries that were shuffled away still belong on the map.
  const placed = new Set(nodes.map((n) => n.id));
  const strays = shortlist(s).filter((i) => !placed.has(aid("idea", i.id)));
  if (strays.length) {
    nodes.push({ id: "earlier", label: "Kept from earlier industries", parent: "brief" });
    for (const i of strays) nodes.push({ id: aid("idea", i.id), label: i.name, parent: "earlier", sublabel: "kept", emphasis: true });
  }
  const cards = industries
    .map((indId) => ({ ind: industryIn(s.custom_industries, indId), ideas: industryIdeas(s, indId) }))
    .filter((x) => x.ind && x.ideas.length)
    .slice(0, 4)
    .map((x, k) => ({ dot: (["cyan", "emerald", "violet", "amber"] as const)[k], title: x.ind!.name, items: x.ideas.map((i) => `${i.name}: ${clip(i.pitch, 110)}`) }));
  return {
    schema_version: 1,
    diagram_type: "tree",
    meta: meta(s, "Idea map", s.brief?.challenge ?? "Your brief, the areas of home life it touches, and the ideas in each."),
    layout: { direction: "right" },
    nodes,
    ...(cards.length ? { cards } : {}),
  };
}

// ---------- log: everything that happened ----------

const LANE_OF: Record<TimelineKind, string> = {
  brief: "you", explore: "you", keep: "you", plan: "you",
  industries: "ideas", ideas: "ideas", shuffle: "ideas", augment: "ideas", novelty: "ideas",
  prototype: "proto", sharks: "sharks", problem: "ideas", other: "you",
};
const KIND_OF: Partial<Record<TimelineKind, string>> = { brief: "action", explore: "action", keep: "action", plan: "recovery", ideas: "change", industries: "change", shuffle: "change", augment: "change", prototype: "change", sharks: "default", problem: "alert" };

export function journeyDiagram(s: TankSession): Diagram {
  const steps = sessionTimeline(s);
  // Archify wants distinct, ordered times; steps in the same second are spaced one second apart.
  let last = 0;
  const events = steps.map((st, k) => {
    const t = Math.max(Date.parse(st.at) || 0, last + 1000);
    last = t;
    return {
      id: `e${k + 1}`,
      at: new Date(t).toISOString().replace(/\.\d{3}Z$/, "Z"),
      title: clip(st.title, 70),
      ...(st.detail ? { detail: clip(st.detail, 280) } : {}),
      lane: LANE_OF[st.kind] ?? "you",
      kind: KIND_OF[st.kind] ?? "default",
    };
  });
  if (!events.length) events.push({ id: "e1", at: new Date(Date.parse(s.created_at) || Date.now()).toISOString().replace(/\.\d{3}Z$/, "Z"), title: "Session started", lane: "you", kind: "action" });
  const used = new Set(events.map((e) => e.lane));
  const lanes = [
    { id: "you", label: "Your choices" },
    { id: "ideas", label: "Ideas" },
    { id: "proto", label: "Prototype" },
    { id: "sharks", label: "Sharks" },
  ].filter((l) => used.has(l.id));
  return {
    schema_version: 1,
    diagram_type: "timeline",
    meta: { ...meta(s, "Journey log", `${steps.length} steps, from the brief to the plan.`), evidence: "observed" },
    layout: { breaks: "auto" },
    lanes,
    events,
  };
}

// ---------- launch: the eight-week plan as a workflow ----------

/** Where each plan task sits in the workflow: its column (phase), and any task folded into it. */
const BOXES: Record<string, { col: number; lane?: PlanLane | "paperwork"; tag?: string; fold?: string[] }> = {
  parts: { col: 0 },
  print: { col: 0 },
  ai_bench: { col: 0 },
  fit: { col: 1 },
  bench: { col: 1, tag: "Gate 1" },
  homes: { col: 2, tag: "Gate 2", fold: ["use", "sharks"] },
  price: { col: 2 },
  bom: { col: 3 },
  tooling: { col: 3 },
  ondevice: { col: 3 },
  cost_gate: { col: 4, tag: "Gate 3" },
  certify: { col: 4, lane: "paperwork" },
  page: { col: 5, fold: ["share"] },
  commit: { col: 5, lane: "customers", tag: "Gate 4" },
};
const TYPE_OF: Record<string, string> = { owner: "frontend", maker: "backend", ai: "cloud", customers: "external", paperwork: "database" };
const LABEL_OF: Record<string, string> = { page: "Store page", commit: "Pre-orders" };

function planCards(p: LaunchPlan, s: TankSession) {
  const panel = readPanel(s);
  const rank = panel?.ranking.find((r) => r.idea_id === p.idea?.id);
  const m = (n: number) => planMoney(p, n);
  const callouts = panelCallouts(s).flatMap((c) => (c.idea ? [`${c.label}: ${c.idea.name} (${c.reading})`] : []));
  return [
    { dot: "cyan", title: `The winner: ${p.name}`, items: [p.idea?.pitch ?? "", rank ? `Shark score ${rank.total} out of 30 (${rank.ins} in, ${rank.outs} out)` : "", panel?.recommendation.idea_id === p.idea?.id ? clip(panel?.recommendation.rationale ?? "", 300) : "", ...callouts].filter(Boolean) },
    { dot: "rose", title: "Four pass/fail gates", items: p.phases.map((ph) => `${ph.label}: ${ph.gate}`) },
    { dot: "violet", title: "The AI, made concrete", items: [`What it must do: ${p.ai.capability.join("; ")}`, `Prototype: ${p.ai.prototype}`, `Production: ${p.ai.production}`, ...p.ai.privacy.map((x) => `Promise from the brief: ${x}`)] },
    {
      dot: "amber",
      title: "Bill of materials (rough count: replace with quotes)",
      items: [
        ...p.bom.lines.map((l) => `${l.part}: ${m(l.cost)}`),
        `Assembly, test, box and manual: ${m(p.bom.assembly)}`,
        `Freight and duty (about 10%): ${m(p.bom.freight)}`,
        `Landed cost: ${m(p.bom.landed)} a unit${p.bom.ceiling ? `, against a ceiling of ${m(p.bom.ceiling)} (a third of the price)` : ""}`,
        p.price ? `Price ${m(p.price.target)} (range ${m(p.price.low)} to ${m(p.price.high)}): margin about ${p.bom.margin}%` : "",
      ].filter(Boolean),
    },
    ...(p.sharkTests.length || p.splits.length ? [{ dot: "orange", title: "The Sharks' doubts, turned into tests", items: [...p.sharkTests.map((t) => `${t.shark}: ${t.test}`), ...p.splits.map((x) => `Disagreement: ${x}`)] }] : []),
    { dot: "slate", title: "Compliance and shipping", items: p.compliance },
    {
      dot: "emerald",
      title: "Launch numbers and files",
      items: [
        p.price ? `Pre-order price: ${m(p.price.target)}` : "Pre-order price: the brief's retail price",
        `Commit to the first ${p.batch.units} units at ${p.launch.preorders} pre-orders by week 8`,
        p.launch.upfront ? `First batch at the landed cost: about ${m(p.bom.landed * p.batch.units)} of the ${m(p.launch.upfront)} budget, leaving ${m(p.launch.upfront - p.bom.landed * p.batch.units)} for tooling and certification` : "",
        `Housing: STL and OpenSCAD source in the Prototype stage${p.print.size ? ` (${p.print.size}${p.print.grams ? `, about ${p.print.grams} g` : ""})` : ""}`,
        "Report, skill file and session: the downloads on this page",
      ].filter(Boolean),
    },
  ];
}

export function launchDiagram(s: TankSession): Diagram {
  const p = launchPlan(s, planWinner(s));
  const byId = new Map(p.tasks.map((t) => [t.id, t]));
  const nodes = Object.entries(BOXES).flatMap(([id, box]) => {
    const t = byId.get(id);
    if (!t) return [];
    const lane = box.lane ?? t.lane;
    const folded = (box.fold ?? []).map((f) => byId.get(f)).filter((x): x is PlanTask => !!x);
    const when = `Week ${t.week}${folded.length ? `–${Math.max(t.week, ...folded.map((f) => f.week))}` : ""}`;
    const text = [`${when}. ${t.detail}`, ...folded.map((f) => `${f.title}. ${f.detail}`)].join(" ");
    return [{
      id,
      lane,
      col: box.col,
      type: t.gate ? "security" : TYPE_OF[lane],
      label: LABEL_OF[id] ?? t.label,
      sublabel: clip(t.sublabel, 24),
      ...(box.tag ? { tag: box.tag } : {}),
      ...(t.gate ? { emphasis: true } : {}),
      explanation: clip(text, 1200),
    }];
  });
  const edges = [
    { id: "e1", from: "parts", to: "fit" },
    { id: "e2", from: "print", to: "fit" },
    { id: "e3", from: "ai_bench", to: "bench" },
    { id: "e4", from: "fit", to: "bench" },
    { id: "e5", from: "bench", to: "homes", label: "pass" },
    { id: "e6", from: "homes", to: "price" },
    { id: "e7", from: "price", to: "bom" },
    { id: "e8", from: "bom", to: "tooling" },
    { id: "e9", from: "bench", to: "ondevice" },
    { id: "e10", from: "bom", to: "cost_gate" },
    { id: "e11", from: "cost_gate", to: "certify" },
    { id: "e12", from: "cost_gate", to: "page", label: "pass" },
    { id: "e13", from: "page", to: "commit" },
  ];
  const used = new Set(nodes.map((n) => n.lane));
  const lanes = [...PLAN_LANES, { id: "paperwork" as const, label: "Paperwork" }].filter((l) => used.has(l.id));
  return {
    schema_version: 2, // version 2 sizes the columns to fit the boxes
    diagram_type: "workflow",
    meta: {
      ...meta(s, `Launch plan: ${p.name}`, `Eight weeks from the winning idea to ${p.launch.preorders} pre-orders. Select a box for what to do, what it costs and the gate to pass.`),
      legend: { entries: { frontend: { label: "Store owner" }, backend: { label: "Make" }, cloud: { label: "AI and firmware" }, external: { label: "Customers" }, database: { label: "Paperwork" }, security: { label: "Pass/fail gate" } } },
    },
    lanes,
    phases: [
      { id: "p1", label: "Weeks 1–2 · Prototype", fromCol: 0, toCol: 1 },
      { id: "p2", label: "Weeks 3–4 · Homes", fromCol: 2, toCol: 2 },
      { id: "p3", label: "Weeks 5–6 · Cost and comply", fromCol: 3, toCol: 4 },
      { id: "p4", label: "Weeks 7–8 · Launch", fromCol: 5, toCol: 5, variant: "emphasis" },
    ],
    mainPath: ["print", "fit", "bench", "homes", "price", "bom", "cost_gate", "page", "commit"],
    nodes,
    edges,
    cards: planCards(p, s),
  };
}

// ---------- weeks: the same plan on a calendar ----------

/** The Monday after the day the winner was picked (or the session last changed). */
export function planStart(s: TankSession): Date {
  const from = new Date(Date.parse(s.winner?.decided_at ?? s.updated_at ?? s.created_at) || Date.now());
  const d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
  const add = ((8 - d.getUTCDay()) % 7) || 7; // days to the next Monday
  d.setUTCDate(d.getUTCDate() + add);
  return d;
}

export function weeksDiagram(s: TankSession): Diagram {
  const p = launchPlan(s, planWinner(s));
  const start = planStart(s);
  const sg = p.currency === "SGD" || p.currency === "S$";
  const offset = sg ? "+08:00" : "Z";
  const at = (t: PlanTask) => {
    const d = new Date(start);
    d.setUTCDate(d.getUTCDate() + (t.week - 1) * 7 + t.day);
    return `${d.toISOString().slice(0, 10)}T${t.gate ? "17:00" : "09:00"}:00${offset}`;
  };
  const tasks = [...p.tasks].sort((a, b) => a.week - b.week || a.day - b.day);
  const events = tasks.map((t) => ({
    id: `t_${t.id}`,
    at: at(t),
    title: clip(t.title, 70),
    detail: clip(`${p.phases[t.phase].label}. ${t.detail}`, 1200),
    lane: t.lane,
    kind: t.gate ? "alert" : "default",
  }));
  const used = new Set(events.map((e) => e.lane));
  const day = (n: number) => {
    const d = new Date(start);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  };
  return {
    schema_version: 1,
    diagram_type: "timeline",
    meta: {
      ...meta(s, `Week by week: ${p.name}`, `From ${day(0)} to ${day(53)}. Red marks a pass/fail gate; select an event for what to do.`),
      evidence: "illustrative",
      ...(sg ? { timezone: "Asia/Singapore" } : {}),
    },
    layout: { breaks: "none", width: 1100 },
    lanes: PLAN_LANES.filter((l) => used.has(l.id)),
    events,
    cards: [
      { dot: "rose", title: "Four pass/fail gates", items: p.phases.map((ph) => `${ph.label}: ${ph.gate}`) },
      { dot: "cyan", title: "Each phase", items: p.phases.map((ph) => `${ph.label}: ${ph.goal}`) },
    ],
  };
}

export function planDiagram(s: TankSession, view: PlanView): Diagram {
  return view === "map" ? ideaMapDiagram(s) : view === "log" ? journeyDiagram(s) : view === "weeks" ? weeksDiagram(s) : launchDiagram(s);
}
