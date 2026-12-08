// Stage 6 (Plan): the session as three Archify diagrams the owner can explore and download.
//   map     the brief, the industries and every idea in them (tree)
//   log     everything that happened, in order (timeline)
//   launch  what to do next with the winning idea (workflow)
// Pure: builds the diagram descriptions only. src/lib/tank/archify.ts draws them.
import { industryById } from "../../../config/tank/industries";
import { tankShark } from "../../../config/tank/sharks";
import { panelCallouts, readPanel } from "./panel";
import { sessionTimeline, type TimelineKind } from "./timeline";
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
    const ind = industryById(indId);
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
    .map((indId) => ({ ind: industryById(indId), ideas: industryIdeas(s, indId) }))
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

// ---------- launch: what to do next ----------

export function launchDiagram(s: TankSession): Diagram {
  const win = planWinner(s);
  const name = win?.name ?? "Your idea";
  const model = win?.model3d;
  const dims = win ? `${win.dimensions.length_mm} × ${win.dimensions.width_mm} × ${win.dimensions.height_mm} mm` : "";
  const panel = readPanel(s);
  const rank = panel?.ranking.find((r) => r.idea_id === win?.id);
  const evals = (panel?.evaluations ?? []).filter((e) => e.idea_id === win?.id);
  const ask = (sharkId: string) => evals.find((e) => e.shark_id === sharkId)?.question ?? "";
  const parts = (win?.materials ?? []).slice(0, 5);

  const nodes = [
    { id: "choose", lane: "owner", col: 0, type: "frontend", icon: "flag", label: "Pick winner", sublabel: clip(name, 24), emphasis: true,
      explanation: clip(`${name}: ${win?.pitch ?? ""}${rank ? ` Shark score ${rank.total} out of 30 (${rank.ins} in, ${rank.outs} out).` : ""}${panel?.recommendation.rationale ? ` ${panel.recommendation.rationale}` : ""}`, 1200) },
    { id: "print", lane: "maker", col: 1, type: "backend", icon: "start", label: "Print housing", sublabel: model?.report?.printable ? "STL ready" : "build the 3D model",
      explanation: clip(`Download the STL from the Prototype stage and print it${model?.report ? ` (${model.report.bbox_mm.map((n) => Math.round(n)).join(" × ")} mm, about ${Math.round(model.report.est_grams)} g of PLA)` : dims ? ` (${dims})` : ""}. Print the plain-prompt idea next to it to show the difference.`, 1200) },
    { id: "parts", lane: "maker", col: 2, type: "backend", icon: "briefcase", label: "Fit the parts", sublabel: clip(parts[0] || "sensor and board", 22),
      explanation: clip(`Fit off-the-shelf parts into the printed housing: ${parts.join(", ") || "the sensor, the board and the power supply"}. ${win?.form ?? ""}`, 1200) },
    { id: "home", lane: "customers", col: 3, type: "external", icon: "person", label: "Home test", sublabel: "five homes, two weeks",
      explanation: clip(`Put working prototypes in five real homes for two weeks. Questions the Sharks want answered: ${[ask("sparks"), ask("parks")].filter(Boolean).join(" ") || "Does it get used after the first week? Would someone pay for it?"}`, 1200) },
    { id: "money", lane: "owner", col: 4, type: "security", icon: "decision", label: "Cost check", sublabel: "unit cost vs price",
      explanation: clip(`Get two supplier quotes for the parts and the moulded housing, then check the margin against the retail price in the brief (${s.brief?.budget ?? "see the brief"}). ${ask("bucks")} ${ask("snarks")}`.trim(), 1200) },
    { id: "list", lane: "owner", col: 5, type: "cloud", icon: "success", label: "List online", sublabel: "pre-order page",
      explanation: clip(`Open a pre-order page on the store with photos of the printed prototype and one clear line on what the AI does. Launch the first batch when pre-orders cover it.`, 1200) },
  ];
  const edges = [
    { id: "e_print", from: "choose", to: "print" },
    { id: "e_parts", from: "print", to: "parts" },
    { id: "e_home", from: "parts", to: "home" },
    { id: "e_money", from: "home", to: "money", label: "still used" },
    { id: "e_list", from: "money", to: "list", label: "margin holds" },
  ];
  const callouts = panelCallouts(s).flatMap((c) => (c.idea ? [`${c.label}: ${c.idea.name} (${c.reading})`] : []));
  const verdicts = evals.map((e) => `${tankShark(e.shark_id).name} (${e.stance}): ${clip(e.verdict, 140)}`);
  const cards = [
    { dot: "cyan", title: `The winner: ${name}`, items: [win?.pitch ?? "", dims ? `Size: ${dims}` : "", rank ? `Shark score: ${rank.total} out of 30` : ""].filter(Boolean) },
    ...(callouts.length ? [{ dot: "violet", title: "The panel's call-outs", items: callouts }] : []),
    ...(verdicts.length ? [{ dot: "amber", title: "What the Sharks said", items: verdicts }] : []),
    { dot: "emerald", title: "Files for the next stage", items: ["STL for printing and OpenSCAD source: Prototype stage", "Report, skill file and session: the downloads on this page"] },
  ];
  return {
    schema_version: 2, // version 2 sizes the columns to fit the boxes
    diagram_type: "workflow",
    meta: {
      ...meta(s, `Launch plan: ${name}`, "From the winning idea to a pre-order page. Select a step to read what to do."),
      legend: { entries: { frontend: { label: "Decide" }, backend: { label: "Make" }, external: { label: "Test with people" }, security: { label: "Check the money" }, cloud: { label: "Sell" } } },
    },
    lanes: [
      { id: "owner", label: "Store owner" },
      { id: "maker", label: "Maker" },
      { id: "customers", label: "Customers" },
    ],
    mainPath: nodes.map((n) => n.id),
    nodes,
    edges,
    cards,
  };
}

export function planDiagram(s: TankSession, view: PlanView): Diagram {
  return view === "map" ? ideaMapDiagram(s) : view === "log" ? journeyDiagram(s) : launchDiagram(s);
}
