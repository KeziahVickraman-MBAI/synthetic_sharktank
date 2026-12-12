// Stage 7: the report, the skill and the data exports (BUILD.md module H).
// PURE builders: a session (plus, for the skill, the prompt, framework and persona texts) in;
// a string or a plain object out. No fs, no environment, no fetch, no "server-only", so this file
// is safe in the browser, on the server and in tests. exportsServer.ts only gathers the inputs.
// Rule for every export: no key, token, outside file path or environment value.
import { matrixRows, matrixMovement, moonshots } from "./practicality";
import { closestProducts } from "./productReferences";
import { z } from "zod";
import { SHARK_DISCLAIMER, TANK_SHARKS, modelledOnLine } from "../../../config/tank/sharks";
import { typicalBaseline } from "./actions";
import { panelCallouts, readPanel, type CalloutView } from "./panel";
import { briefText } from "./brief";
import { UserError } from "./errors";
import { STAGES, type StageId, RETIRED_STAGES } from "./flow";
import { DRIVER_LABEL, OP_LABEL, dimsText } from "./ideas";
import {
  BaselineIdeaOutput,
  BranchIdeaOutput,
  CardsOutput,
  LENSES,
  LENS_MAX,
  PROVIDERS,
  providerInfo,
  PersonasOutput,
  PlatformIdeaOutput,
  RecommendationOutput,
  SHAPES,
  SHAPE_SIZE,
  ShapeProgramOutput,
  SharkEvalOutput,
  TOTAL_MAX,
  grownIdeas,
  ideaById,
  treeIdeas,
  type Driver,
  type Idea,
  type IdeaOp,
  type Model3D,
  type NoveltyPoint,
  type PanelRank,
  type PanelSplit,
  type ProviderId,
  type SetStats,
  type SharkEvaluation,
  type TankSession,
} from "./types";

export const APP_NAME = "Synthetic Shark Tank";
export const EXPORT_KINDS = ["report", "report_md", "skill", "session", "calls", "tree", "bmc"] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number];
export const isExportKind = (v: string | null | undefined): v is ExportKind => (EXPORT_KINDS as readonly string[]).includes(v ?? "");

// ---------- secrets never leave ----------

/** Shapes that look like a key, a token, a secret assignment or a path outside the project. */
const SECRET_SHAPES: [RegExp, string][] = [
  [/\bsk-[A-Za-z0-9_*-]{6,}/g, "[redacted key]"],
  [/\b(?:gh[pousr]_|github_pat_)[A-Za-z0-9_]{6,}/g, "[redacted token]"],
  [/\bBearer\s+[A-Za-z0-9._~+/=-]{6,}/g, "[redacted token]"],
  [/\b[A-Z0-9_]*(?:API_KEY|TOKEN|SECRET|PASSWORD)\s*=\s*[^\s"'`,;}]*/g, "[redacted setting]"],
  [/(?:\/Users|\/home)\/[^\s"'`)<>,;]+/g, "[path]"],
  [/\b[A-Za-z]:\\Users\\[^\s"'`)<>,;]+/g, "[path]"],
];

/** Remove anything key-like from a piece of text. `secrets` are exact values to remove as well (the server passes its own). */
export function redact(text: string, secrets: readonly string[] = []): string {
  let out = text;
  for (const s of secrets) if (s.length >= 8) out = out.split(s).join("[redacted]");
  for (const [shape, word] of SECRET_SHAPES) out = out.replace(shape, word);
  return out;
}

/** The same, for every string inside a value that will be written as JSON. */
export function redactDeep<T>(value: T, secrets: readonly string[] = []): T {
  if (typeof value === "string") return redact(value, secrets) as unknown as T;
  if (Array.isArray(value)) return value.map((v) => redactDeep(v, secrets)) as unknown as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, redactDeep(v, secrets)])) as T;
  return value;
}

// ---------- small helpers ----------

const clean = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();
/** Session text written into Markdown: one line, with the characters Markdown or HTML would act on escaped. */
const md = (v: unknown) => clean(v).replace(/([\\`*_[\]<>|])/g, "\\$1");
const f3 = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v.toFixed(3) : "not measured");
const one = (v: number) => v.toFixed(1);
const listWords = (items: string[]) => (items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);
export const providerLabel = (id: string) => providerInfo(id).label;
const laneText = (i: Idea) => `${providerLabel(i.provider)} (${i.demo ? "scripted demo" : i.model})`;

/** A code fence that is longer than any run of backticks inside the text. */
function fence(text: string, lang = ""): string {
  const longest = Math.max(2, ...(text.match(/`+/g) ?? []).map((m) => m.length));
  const f = "`".repeat(longest + 1);
  return `${f}${lang}\n${text.trim()}\n${f}`;
}

export const slug = (text: string, max = 48) => {
  const full = text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (full.length <= max) return full;
  // Cut at the last whole word that fits, not in the middle of one.
  const cut = full.slice(0, max + 1);
  const end = cut.lastIndexOf("-");
  return (end > 0 ? cut.slice(0, end) : full.slice(0, max)).replace(/-+$/, "");
};

/** A file name from the winner, or else from the challenge. The skill is always SKILL.md. */
export function exportFile(s: TankSession, kind: ExportKind): { filename: string; contentType: string } {
  const winner = ideaById(s, s.winner?.idea_id);
  const base = (winner ? slug(winner.name) : slug((s.brief?.challenge ?? "").replace(/^how might we design a new physical product for /i, ""), 40)) || slug(s.id) || "session";
  if (kind === "skill") return { filename: "SKILL.md", contentType: "text/markdown; charset=utf-8" };
  if (kind === "bmc") return { filename: `${base}-business-model-canvas.html`, contentType: "text/html; charset=utf-8" };
  if (kind === "report" || kind === "report_md") return { filename: `${base}-report.md`, contentType: "text/markdown; charset=utf-8" };
  return { filename: `${base}-${kind}.json`, contentType: "application/json; charset=utf-8" };
}

// ---------- the report model (shared by the screen and the Markdown report) ----------

export interface LineageStep {
  idea: Idea;
  point: NoveltyPoint | null;
  parents: Idea[]; // two for a merge
  kicker: string; // "Seed", "Step 1", ...
  facts: { label: string; text: string }[]; // what changed at this step
}

function trailTo(s: TankSession, id: string | undefined): Idea[] {
  const out: Idea[] = [];
  const seen = new Set<string>();
  for (let cur = ideaById(s, id); cur && !seen.has(cur.id); cur = ideaById(s, cur.parents[0])) {
    out.unshift(cur);
    seen.add(cur.id);
  }
  return out;
}

/** The path from an idea's seed to the idea, following the first parent. A merge lists both parents. */
export function lineage(s: TankSession, ideaId: string): LineageStep[] {
  const same = (a: string, b: string) => clean(a).toLowerCase() === clean(b).toLowerCase();
  return trailTo(s, ideaId).map((idea, n) => {
    const parents = idea.parents.map((p) => ideaById(s, p)).filter((p): p is Idea => !!p);
    const facts: LineageStep["facts"] = [];
    if (parents.length > 1) facts.push({ label: "Merged from", text: listWords(parents.map((p) => p.name)) });
    if (idea.card) facts.push({ label: "What-if card", text: `${idea.card.title}: ${idea.card.text}` });
    if (idea.instruction && !(idea.card && (same(idea.instruction, idea.card.title) || same(idea.instruction, idea.card.text))))
      facts.push({ label: idea.op === "mutate" ? "Random twist" : idea.op === "merge" ? "Merge note" : idea.driver === "human" ? "The human asked" : "Instruction", text: idea.instruction });
    if (idea.op === "generate" && idea.analogy) facts.push({ label: "Forced analogy", text: idea.analogy });
    if (idea.change) facts.push({ label: "What changed", text: idea.change });
    return { idea, point: s.novelty?.points[idea.id] ?? null, parents, kicker: n === 0 ? (idea.op === "generate" ? "Seed" : "Start") : `Step ${n}`, facts };
  });
}

/** One line for a lineage step: "Augmented · AI model · GLM (demo)". */
export const stepLine = (st: LineageStep) => `${OP_LABEL[st.idea.op]} · ${DRIVER_LABEL[st.idea.driver]} · ${laneText(st.idea)}`;

export interface PrintNote {
  state: "none" | "failed" | "ready" | "check";
  line: string;
  warnings: string[];
}
export function printNote(m: Model3D | null): PrintNote {
  if (!m || !m.report) return m?.error ? { state: "failed", line: `The 3D model could not be built: ${m.error}`, warnings: [] } : { state: "none", line: "No 3D model built yet. Build one in the Prototype stage.", warnings: [] };
  const r = m.report;
  const size = r.bbox_mm.map((v) => Math.round(v)).join(" × ");
  if (r.printable) return { state: "ready", line: `Printable as it is: one watertight piece, ${size} mm, about ${Math.round(r.est_grams)} g of PLA.`, warnings: r.warnings.slice(0, 3) };
  const why = [!r.watertight && "it is not a closed solid", r.components !== 1 && `it is in ${r.components} separate pieces`, !r.fits_bed && "it does not fit a 220 × 220 × 250 mm printer", r.footprint_mm2 < 60 && "it does not sit flat on the print bed"].filter((x): x is string => !!x);
  return { state: "check", line: `Not printable yet: ${why.join(", ") || "a blocking check failed"}.`, warnings: r.warnings.slice(0, 3) };
}

export interface PairSide {
  idea: Idea;
  point: NoveltyPoint | null;
  stl: { href: string; filename: string } | null;
  print: PrintNote;
}
const pairSide = (s: TankSession, idea: Idea): PairSide => ({
  idea,
  point: s.novelty?.points[idea.id] ?? null,
  stl: idea.model3d?.hash ? { href: `/api/tank/cad/mesh?hash=${encodeURIComponent(idea.model3d.hash)}`, filename: `${slug(idea.name) || "design"}-${idea.set}.stl` } : null,
  print: printNote(idea.model3d),
});

export interface SharkLine {
  id: string;
  name: string;
  role: string;
  contrarian: boolean;
  ev: SharkEvaluation;
}

export interface ReportModel {
  crowned: boolean; // false = only the panel's pick so far
  idea: Idea;
  point: NoveltyPoint | null;
  decision: { state: "pending" | "accepted" | "override"; headline: string; why: string; panelPick: Idea | null; panelTotal: number | null };
  lineage: LineageStep[];
  rank: PanelRank | null;
  position: number; // 1 = top of the panel's ranking
  judged: number;
  control: { idea: Idea; rank: PanelRank } | null;
  sharks: SharkLine[];
  splits: PanelSplit[];
  callouts: CalloutView[]; // most novel, most practical, most integrated (worked out in code)
  novelty: {
    engine: string;
    engineNote: string;
    baseline: SetStats | null;
    platform: SetStats | null;
    tree: SetStats | null;
    uplift: number | null;
    upliftNote: string;
    radius: number;
    winnerNote: string;
    n: number;
  } | null;
  pair: { winner: PairSide; baseline: PairSide | null; same: boolean; options: Idea[] };
  journey: {
    mode: "live" | "demo";
    generated: { set: string; total: number; byProvider: { provider: ProviderId; n: number }[] }[];
    grown: number;
    byOp: Record<Exclude<IdeaOp, "generate">, number>;
    byDriver: Record<Driver, number>;
    pruned: number;
    domains: { provider: ProviderId; domains: string[] }[];
    prompts: { id: string; version: string }[];
  };
}

/** Everything the report shows. Null until the Sharks have judged. */
export function reportModel(s: TankSession): ReportModel | null {
  const panel = readPanel(s); // panels stored before the move to three lenses are ranked again on the three
  if (!panel) return null;
  const panelPick = ideaById(s, panel.recommendation.idea_id);
  const idea = ideaById(s, s.winner?.idea_id) ?? panelPick;
  if (!idea) return null;
  const crowned = !!s.winner && s.winner.idea_id === idea.id;
  const rankOf = (id: string | null | undefined) => panel.ranking.find((r) => r.idea_id === id) ?? null;
  const rank = rankOf(idea.id);
  const panelTotal = rankOf(panelPick?.id)?.total ?? null;

  const decision: ReportModel["decision"] = !crowned
    ? { state: "pending", headline: "The panel's pick. It has not been confirmed yet.", why: panel.recommendation.rationale, panelPick, panelTotal }
    : s.winner!.decision === "override"
      ? { state: "override", headline: "Your choice. You overruled the panel.", why: s.winner!.reason, panelPick, panelTotal }
      : { state: "accepted", headline: panelPick?.id === idea.id ? "The panel's pick, and you agreed." : "You confirmed the panel's pick. The panel has been run again since.", why: panel.recommendation.rationale, panelPick, panelTotal };

  const evs = panel.evaluations.filter((e) => e.idea_id === idea.id);
  const order = (id: string) => {
    const k = TANK_SHARKS.findIndex((x) => x.id === id);
    return k < 0 ? 99 : k;
  };
  const sharks: SharkLine[] = [...evs]
    .sort((a, b) => order(a.shark_id) - order(b.shark_id))
    .map((ev) => {
      const sh = TANK_SHARKS.find((x) => x.id === ev.shark_id);
      return { id: ev.shark_id, name: sh?.name ?? ev.shark_id, role: sh?.role ?? "Shark", contrarian: !!sh?.contrarian, ev };
    });

  const controlIdea = ideaById(s, panel.control_id);
  const controlRank = rankOf(panel.control_id);
  const control = controlIdea && controlRank && controlIdea.id !== idea.id ? { idea: controlIdea, rank: controlRank } : null;

  const nov = s.novelty;
  const point = nov?.points[idea.id] ?? null;
  let novelty: ReportModel["novelty"] = null;
  if (nov) {
    const u = nov.uplift;
    const engineNote = nov.engine.startsWith("sample")
      ? "These are the sample session's synthetic numbers, not measurements."
      : nov.engine.startsWith("lexical")
        ? "Measured with the lexical fallback (shared words, not meaning), because the embedding service was off. Treat the distances as rough."
        : "Measured with sentence embeddings.";
    const upliftNote =
      u === null || !Number.isFinite(u)
        ? "The uplift could not be measured: it needs a baseline set and a platform set."
        : u < 1.2
          ? `The platform did not diverge much in this run: its ideas are ${u.toFixed(2)}× as varied as the baseline's (1.00× would mean no difference).`
          : `The platform set is ${u.toFixed(2)}× as varied as the baseline set.`;
    const times = point && nov.baseline_radius > 0 ? point.dist / nov.baseline_radius : null;
    const winnerNote = point
      ? `${idea.name} sits ${f3(point.dist)} from the centre of the baseline ideas${times ? `, ${times.toFixed(1)}× as far out as a typical baseline idea (${f3(nov.baseline_radius)})` : ""}. Novelty index ${Math.round(point.index)} / 100, rarity rank ${point.rank} of ${nov.n}.`
      : `${idea.name} has not been measured yet.`;
    novelty = { engine: nov.engine, engineNote, baseline: nov.sets.baseline, platform: nov.sets.platform, tree: nov.sets.tree, uplift: u, upliftNote, radius: nov.baseline_radius, winnerNote, n: nov.n };
  }

  const pts = nov?.points;
  const options = s.ideas.filter((i) => i.set === "baseline").sort((a, b) => (pts?.[a.id]?.dist ?? 9) - (pts?.[b.id]?.dist ?? 9));
  const chosenBase = ideaById(s, s.winner?.baseline_id) ?? controlIdea ?? typicalBaseline(s);
  const base = chosenBase && chosenBase.set === "baseline" ? chosenBase : null;

  const grown = grownIdeas(s);
  const count = <K extends string>(keys: readonly K[], of: (i: Idea) => string) => Object.fromEntries(keys.map((k) => [k, grown.filter((i) => of(i) === k).length])) as Record<K, number>;

  return {
    crowned,
    idea,
    point,
    decision,
    lineage: lineage(s, idea.id),
    rank,
    position: rank ? panel.ranking.indexOf(rank) + 1 : 0,
    judged: panel.option_ids.length,
    control,
    sharks,
    splits: panel.splits.filter((sp) => sp.idea_id === idea.id),
    callouts: panelCallouts(s),
    novelty,
    pair: { winner: pairSide(s, idea), baseline: base ? pairSide(s, base) : null, same: !!base && base.id === idea.id, options },
    journey: {
      mode: s.mode,
      generated: (["baseline", "platform"] as const).map((set) => {
        const made = s.ideas.filter((i) => i.set === set && i.op === "generate");
        return { set, total: made.length, byProvider: PROVIDERS.map((p) => ({ provider: p.id, n: made.filter((i) => i.provider === p.id).length })) };
      }),
      grown: grown.length,
      byOp: count(["iterate", "mutate", "merge"] as const, (i) => i.op),
      byDriver: count(["human", "model", "rulebreak"] as const, (i) => i.driver),
      pruned: s.ideas.filter((i) => i.pruned).length,
      domains: s.runs.filter((r) => r.set === "platform" && r.analogy_domains.length > 0).map((r) => ({ provider: r.provider, domains: r.analogy_domains })),
      prompts: Object.entries(s.prompt_versions_used)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([id, version]) => ({ id, version })),
    },
  };
}

const sharkName = (id: string) => TANK_SHARKS.find((x) => x.id === id)?.name ?? id;
const lensName = (id: string) => LENSES.find((l) => l.id === id)?.label ?? id;
/** "Feasibility: Bucks 4, Sparks 8 (4 apart)" */
export const splitLine = (sp: PanelSplit) => `${lensName(sp.lens)}: ${sharkName(sp.low.shark_id)} ${sp.low.score}, ${sharkName(sp.high.shark_id)} ${sp.high.score} (${sp.gap} apart)`;

// ---------- the report as Markdown ----------

export function reportMarkdown(s: TankSession, now: string): string {
  const m = reportModel(s);
  if (!m) throw new UserError("There is no report yet. Let the Sharks judge your shortlist first.");
  const i = m.idea;
  const L: string[] = [];
  const p = (...lines: string[]) => L.push(...lines, "");

  p(`# ${md(i.name)}`, `*${md(i.pitch)}*`);
  p(`${APP_NAME} report · ${now.slice(0, 10)} · ${m.journey.mode === "demo" ? "demo run (scripted sample output, no model was called)" : "live run"} · session \`${s.id}\``);
  if (!m.crowned) p("> No winner has been confirmed yet. This report describes the panel's pick.");

  p("## 1. The winning concept");
  if (s.brief) p(`**The challenge.** ${md(s.brief.challenge)}`);
  p(md(i.description));
  p(`- **Materials:** ${i.materials.map(md).join(", ") || "not given"}`, `- **Rough size:** ${dimsText(i)}`, `- **Written by:** ${md(laneText(i))}`, `- **How it was chosen:** ${m.decision.headline} ${md(m.decision.why)}`);
  if (m.decision.state === "override" && m.decision.panelPick) p(`The panel's own pick was ${md(m.decision.panelPick.name)}${m.decision.panelTotal !== null ? ` (${one(m.decision.panelTotal)} / ${TOTAL_MAX})` : ""}: ${md(s.panel!.recommendation.rationale)}`);
  p("### Its lineage");
  m.lineage.forEach((st, n) => {
    L.push(`${n + 1}. **${st.kicker}: ${md(st.idea.name)}** (${md(stepLine(st))}${st.point ? `, novelty index ${Math.round(st.point.index)} / 100` : ""})`);
    for (const f of st.facts) L.push(`   - ${f.label}: ${md(f.text)}`);
  });
  L.push("");

  p("## 2. The scores");
  if (m.rank) {
    p(`**${one(m.rank.total)} / ${TOTAL_MAX}**: the three lens averages (desirability, viability, feasibility) add up to ${one(m.rank.subtotal)}, minus the Contrarian's penalty of ${m.rank.penalty}. ${m.rank.ins} in, ${m.rank.outs} out. Ranked ${m.position} of ${m.judged} options judged.`);
    if (m.control) p(`Baseline control, for comparison: ${md(m.control.idea.name)} scored **${one(m.control.rank.total)} / ${TOTAL_MAX}** (penalty ${m.control.rank.penalty}).`);
    L.push(`| Lens | Framework | Average / ${LENS_MAX}${m.control ? " | Baseline control" : ""} |`, `|---|---|---${m.control ? "|---" : ""}|`);
    for (const l of LENSES) L.push(`| ${l.label} | ${l.framework} | ${one(m.rank.lens[l.id])}${m.control ? ` | ${one(m.control.rank.lens[l.id])}` : ""} |`);
    L.push("");
    for (const c of m.callouts) L.push(`- ${c.label}: ${md(c.idea?.name ?? "Unknown idea")} (${c.reading})`);
    L.push("");
  }
  p("### What each Shark said");
  for (const sh of m.sharks) {
    L.push(`- **${sh.name}, ${sh.role}: ${sh.ev.stance === "in" ? "in" : "out"}.** ${md(sh.ev.verdict)}${sh.ev.generic_penalty ? ` Generic penalty: ${sh.ev.generic_penalty}.` : ""}`);
    for (const l of LENSES) L.push(`  - ${l.label} ${sh.ev.scores[l.id]} / ${LENS_MAX}: ${md(sh.ev.why[l.id])}`);
  }
  L.push("");
  if (m.splits.length) p("### Where the Sharks disagree", ...m.splits.map((sp) => `- ${splitLine(sp)}`));
  p("### What to test next", ...m.sharks.map((sh) => `- ${sh.name}: ${md(sh.ev.question)}`));

  p("## 3. The novelty evidence");
  if (m.novelty) {
    const v = m.novelty;
    const row = (name: string, st: SetStats | null) => (st ? `| ${name} | ${st.n} | ${f3(st.diversity)} | ${f3(st.mean_dist)} | ${Math.round(st.mean_index)} / 100 |` : `| ${name} | 0 | not measured | not measured | not measured |`);
    p("| Set | Ideas | Diversity (mean distance between pairs) | Mean distance from the baseline centre | Mean novelty index |", "|---|---|---|---|---|", row("Baseline", v.baseline), row("Platform", v.platform), row("Grown in the tree", v.tree));
    p(`- **Uplift:** ${v.uplift === null ? "not measured" : `${v.uplift.toFixed(2)}×`} (platform diversity ÷ baseline diversity). ${v.upliftNote}`, `- **The winner:** ${md(v.winnerNote)}`, `- **Engine:** \`${md(v.engine)}\`. ${v.engineNote}`);
    const pts = s.novelty!.points;
    L.push("| Idea | Set | Model | Distance from the baseline centre | Novelty index | Rarity rank |", "|---|---|---|---|---|---|");
    for (const idea of [...s.ideas].filter((x) => pts[x.id]).sort((a, b) => pts[b.id].dist - pts[a.id].dist)) {
      const mark = idea.id === i.id ? " (the winner)" : idea.id === m.pair.baseline?.idea.id ? " (printed beside it)" : "";
      L.push(`| ${md(idea.name)}${mark} | ${idea.op === "generate" ? idea.set : "tree"} | ${providerLabel(idea.provider)} | ${f3(pts[idea.id].dist)} | ${Math.round(pts[idea.id].index)} / 100 | ${pts[idea.id].rank} of ${v.n} |`);
    }
    L.push("");
  } else p("Novelty has not been measured for this session.");

  p("## 4. The matched pair");
  const side = (title: string, x: PairSide) =>
    p(`### ${title}: ${md(x.idea.name)}`, `- Rough size: ${dimsText(x.idea)}`, `- Novelty index: ${x.point ? `${Math.round(x.point.index)} / 100` : "not measured"}`, `- 3D model: ${md(x.print.line)}${x.print.warnings.length ? ` Warnings: ${x.print.warnings.map(md).join("; ")}` : ""}`, `- STL file: ${x.stl ? `\`${x.stl.filename}\`, from the Prototype stage of the platform` : "none yet"}`);
  side("The platform design", m.pair.winner);
  if (m.pair.same) p("The winning concept is itself a baseline idea, so there is no separate design to print beside it.");
  else if (m.pair.baseline) side("The baseline design to print beside it", m.pair.baseline);
  else p("No baseline design has been chosen to print beside it.");

  p("## Novelty × practicality", "AI estimates consider the brief’s budget, size and build limits. Shark practicality is average viability and feasibility × 10. Product references do not affect either axis.");
  p("| Idea | Novelty / 100 | Practicality / 100 | Source | Position |", "|---|---|---|---|---|", ...matrixRows(s).map(r => `| ${md(r.idea.name)} | ${r.novelty ?? "pending"} | ${r.practicality ?? "pending"} | ${r.label} | ${r.box ?? "pending"} |`));
  p("### Estimate to Shark score", ...matrixMovement(s).map(r => `- ${md(r.name)}: ${r.estimate} → ${r.shark} (${r.delta >= 0 ? "+" : ""}${r.delta} points).`));
  p("## Worth showcasing", ...moonshots(s).map(r => `- **${md(r.idea.name)}:** ${md(r.idea.pitch)} Initial AI estimate: ${r.estimate?.score ?? "unavailable"}; current practicality: ${r.practicality ?? "pending"}.`));
  if (!moonshots(s).length) p("No ideas currently meet the moonshot criteria.");
  p("## Product references", "Assumption: suggested comparisons, not verified nearest matches. Evidence refers to the recorded product descriptions and linked sources.");
  for (const idea of s.ideas.filter(i => i.shortlisted)) {
    const refs = closestProducts(idea);
    p(`### ${md(idea.name)}`, ...refs.map(({ product }) => `- **${md(product.name)} — Evidence:** ${md(product.what_it_does)} Checked ${product.checked_on}. ${product.sources.map(source => `[${md(source.label)}](${source.url})`).join(" · ")}`));
    if (!refs.length) p("No sourced comparison in this catalogue.");
  }

  p("## 5. How we got here");
  const j = m.journey;
  for (const g of j.generated) L.push(`- ${g.set === "baseline" ? "Baseline" : "Platform"} ideas generated: ${g.total} (${g.byProvider.map((b) => `${providerLabel(b.provider)} ${b.n}`).join(", ")})`);
  L.push(`- Branches grown in the tree: ${j.grown} (${j.byOp.iterate} iterated, ${j.byOp.mutate} mutated, ${j.byOp.merge} merged; ${j.pruned} pruned)`);
  L.push(`- Who drove them: ${DRIVER_LABEL.human} ${j.byDriver.human}, ${DRIVER_LABEL.model} ${j.byDriver.model}, ${DRIVER_LABEL.rulebreak} ${j.byDriver.rulebreak}`);
  if (s.brief?.provocation) L.push(`- Provocation: ${md(s.brief.provocation.title)}: ${md(s.brief.provocation.text)}`);
  if (s.brief?.persona) L.push(`- Persona: ${md(s.brief.persona.name)} (${md(s.brief.persona.world)}). ${md(s.brief.persona.lens)}`);
  L.push(`- Analogy domains forced: ${j.domains.length ? j.domains.map((d) => `${providerLabel(d.provider)}: ${d.domains.map(md).join(", ")}`).join("; ") : "none recorded"}`);
  L.push(`- Prompt versions: ${j.prompts.length ? j.prompts.map((x) => `\`${x.id}\` v${x.version}`).join(", ") : "none recorded"}`);
  L.push("", "---", `The Sharks are simulated cartoon judges. Each one's judging style is modelled on a real investor's public investing record. ${SHARK_DISCLAIMER} Their verdicts are a starting point for testing with real customers, not proof of a market.`, "");
  return L.join("\n");
}

// ---------- data exports ----------

export const sessionExport = (s: TankSession, now: string) => ({ exported_at: now, app: APP_NAME, session: s });

export function treeExport(s: TankSession, now: string) {
  const nodes = treeIdeas(s);
  const ids = new Set(nodes.map((i) => i.id));
  return {
    exported_at: now,
    session_id: s.id,
    brief: { challenge: s.brief?.challenge ?? null, provocation: s.brief?.provocation ?? null, persona: s.brief?.persona ?? null },
    nodes: nodes.map((i) => ({
      id: i.id,
      name: i.name,
      pitch: i.pitch,
      description: i.description,
      materials: i.materials,
      dimensions: i.dimensions,
      form: i.form,
      analogy: i.analogy,
      set: i.set,
      seed: i.seed,
      pruned: i.pruned,
      shortlisted: i.shortlisted,
      winner: s.winner?.idea_id === i.id,
      driver: i.driver,
      op: i.op,
      provider: i.provider,
      model: i.model,
      instruction: i.instruction,
      card: i.card,
      change: i.change,
      novelty: s.novelty?.points[i.id] ?? null,
    })),
    edges: nodes.flatMap((i) => i.parents.filter((p) => ids.has(p)).map((p) => ({ from: p, to: i.id, driver: i.driver }))),
  };
}

/** One line of the run log (what src/lib/tank/llm.ts writes for every attempt). */
export interface RunCall {
  id: string;
  timestamp: string;
  session_id: string;
  stage: string;
  provider?: string;
  prompt_id: string;
  prompt_version: string;
  prompt_file?: string;
  model: string;
  served_by_model?: string;
  mock?: boolean;
  effort?: string;
  attempt: number;
  variables?: Record<string, string>;
  system?: string;
  user?: string;
  output_raw?: string;
  stop_reason?: string | null;
  usage?: { input_tokens: number; output_tokens: number };
  latency_ms?: number;
  ok?: boolean;
  error?: string;
  meta?: Record<string, unknown>;
}

export function callsSummary(calls: readonly RunCall[]) {
  const by_stage: Record<string, Record<string, number>> = {};
  let live = 0, demo = 0, failed = 0, second_attempts = 0, latency_ms = 0, tokens_in = 0, tokens_out = 0;
  for (const c of calls) {
    const lane = c.provider ?? "unknown";
    by_stage[c.stage] ??= {};
    by_stage[c.stage][lane] = (by_stage[c.stage][lane] ?? 0) + 1;
    if (c.mock) demo++;
    else live++;
    if (!c.ok) failed++;
    if (c.attempt >= 2) second_attempts++;
    latency_ms += c.latency_ms ?? 0;
    tokens_in += c.usage?.input_tokens ?? 0;
    tokens_out += c.usage?.output_tokens ?? 0;
  }
  return { calls: calls.length, live, demo, failed, second_attempts, latency_ms, tokens_in, tokens_out, by_stage };
}

/** Every model call for the session, oldest first, with a small summary. */
export function callsExport(sessionId: string, calls: readonly RunCall[], now: string) {
  const ordered = [...calls].sort((a, b) => String(a.timestamp).localeCompare(String(b.timestamp)));
  return { exported_at: now, session_id: sessionId, summary: callsSummary(ordered), calls: ordered };
}

// ---------- the skill ----------

export interface PromptText {
  id: string;
  version: string;
  system: string;
  user: string;
  description?: string;
}
export interface SkillInputs {
  prompts: PromptText[]; // every tank_* prompt file that exists, at the version the session used
  frameworks: string; // the scoring guide the Sharks are given (config/tank/frameworks.ts)
  personas: { id: string; name: string; role: string; text: string }[]; // from the Shark knowledge graph
  now: string;
}

const STEPS: Record<StageId, { inputs: string; steps: string[]; output: string; prompts: string[] }> = {
  brief: {
    inputs: "The seller's own answers to five questions.",
    steps: [
      "Ask five questions, in plain words: who is it for; what problem are they stuck with; where and when will they use it; what limits must the product respect; what is the budget.",
      'Turn the answers into a structured brief (JSON): `target_user`, `problem`, `context_of_use`, `constraints` (a list), `budget`, and `challenge`, one sentence in the form "How might we design a new physical product for [who], so that this stops happening: [problem]?".',
      "Show the brief and let the user correct it. Lock it once any idea exists: every idea must answer the same brief, or the comparison means nothing.",
    ],
    output: "The brief. Its plain text is what every BASELINE prompt receives.",
    prompts: [],
  },
  play: {
    inputs: "The brief.",
    steps: [
      "Before any idea is generated, deal four what-if cards written for this brief, one of each kind: what if the goal were different; what if a usual constraint did not apply; what if it were used somewhere absurd; what if it borrowed from an unrelated field.",
      "The user picks one card (or writes their own what-if). Save it in the brief as the `provocation`. Do not make ideas without one.",
      "Behind one quiet \"More options\" control, offer a wild card: three eccentric personas who would look at the brief differently. The user may pick one; save it as the `persona`.",
      "Keep it to one choice on one screen: cards to flip, not a form to fill in.",
    ],
    output: "`brief.provocation` (required) and `brief.persona` (optional).",
    prompts: ["tank_rulebreak", "tank_personas"],
  },
  generate: {
    inputs: "The brief with its what-if and persona; up to three different models.",
    steps: [
      "Pick four industries (areas of home life the product could serve, such as looking after elderly relatives, kitchen and cooking, bathroom, energy and utilities) that fit the brief.",
      "For each industry, ask for three ideas pushed away from the average (the brief, the what-if, the persona and one forced distant analogy per idea), spread across the connected models, and for one obvious answer: what any model gives when simply asked. Show the obvious answer in grey beside the others.",
      "Draw the result as a map: the brief in the centre, the four industries around it, the ideas branching from each. Show each idea's novelty number on its node.",
      "Let the owner type up to four industries of their own (they take places on the board and the catalogue fills the rest). Offer these actions: use your own industries, shuffle industries (four new ones; kept ideas stay), shuffle ideas (inside one industry), augment with AI (an improved version replaces the idea and the earlier version is kept) and keep (up to four ideas go forward).",
      "Log every action so the journey can be replayed later.",
      "The detail below describes the model calls behind those actions.",
      "Send the brief to three models from three different makers in parallel (here Claude, GLM and Kimi; GLM and Kimi are open-weight).",
      "From each model ask for a BASELINE set of three ideas: the plain brief and a plain request, with no provocation, no persona and no analogy. This is the control. It shows what a model says when it is simply asked.",
      "From each model ask for a PLATFORM set of three ideas: the brief plus the provocation, the persona and one forced distant analogy per idea, taken from a domain that has nothing to do with the product. Record the domains that were forced.",
      "Every idea has a name, a one-line pitch, a description, materials, rough dimensions in millimetres and a parametric 3D description. Platform ideas also say what they borrowed from their analogy.",
      "Check each reply against its schema, retry once with the error as feedback, and log every attempt.",
      "Never mix the two sets: the obvious answers are the yardstick for everything that follows.",
    ],
    output: "Four industries, three pushed ideas and one obvious answer in each, and up to four kept ideas.",
    prompts: ["tank_baseline", "tank_platform"],
  },
  tree: {
    inputs: "The platform ideas; the user.",
    steps: [
      "Plant three platform ideas as seeds at the root of a visual tree.",
      "Iterate: the user types the change they want, or picks a rule-break card, and the models grow a new branch from that idea.",
      "Branch and rewind: any idea, including an earlier one, can be grown again in another direction. Nothing is ever deleted.",
      "Merge: the user picks two ideas and a model blends them into one hybrid.",
      "Mutate applies a random wild twist. Prune closes a dead end by marking it, never by deleting it.",
      "Label every branch with who drove it (a human edit, an AI model on its own, or a rule-break card) and record the instruction, the card and the model's one sentence on what changed.",
      "Measure each new idea's novelty as soon as it exists (Stage 4), so the user can see which branches drift back to the obvious.",
      "The user shortlists up to four ideas for the prototype and the panel.",
    ],
    output: "The tree (nodes and edges) and a shortlist.",
    prompts: ["tank_iterate", "tank_merge"],
  },
  map: {
    inputs: "Every idea so far.",
    steps: [
      "Embed every idea. The text embedded is: name, pitch, description and the 3D form description.",
      "Compute each idea's distance from the centre of the baseline ideas, and the pairwise diversity inside each set (formulas below).",
      "Show a map with the baseline ideas clustered and the platform ideas spread out.",
      "Show where the three models disagree (the distance between two models' centres), and put the rarest ideas at the top, not the most common.",
      "Say which engine produced the numbers. If the uplift is under 1.2, say plainly that the platform did not diverge much.",
    ],
    output: "A novelty point for every idea, the diversity of each set and the uplift.",
    prompts: [],
  },
  studio: {
    inputs: "The shortlisted ideas and the baseline design they will be compared with.",
    steps: [
      "For each idea, have a model write a shape program (below) from the idea's 3D form description.",
      "Build the program with a real CSG kernel and run the printability checks. If a check fails, give the report back to the model and repair the program; if that fails too, fall back to a simplified solid and say so.",
      "Render the model in the browser and let the user change the named parameters with sliders.",
      "Export STL files. Always export a matched pair: the best BASELINE design and the best PLATFORM design, to print side by side.",
    ],
    output: "For each idea: an STL file, the OpenSCAD source and a printability report. And the matched pair.",
    prompts: ["tank_cad"],
  },
  sharks: {
    inputs: "The shortlist, one baseline idea as a control, and the measured novelty.",
    steps: [
      "Load four Shark personas from a knowledge graph (nodes: shark, expertise, investment style, past deal, pet hate). The Sharks are cartoon characters; each one's judging style is modelled on a real investor's public record, and every deal and rule in the graph has a source URL.",
      "Each Shark scores every option from 1 to 10 on three lenses, with a one-sentence reason for each: desirability, viability and feasibility (design thinking). Each Shark is decisive on its own lens. Each also says in or out, gives a two-sentence verdict in the cartoon character's voice and asks one tough question.",
      "One Shark is the mandatory Contrarian. Its job is to penalise anything generic or close to the baseline: it is shown the measured novelty index and takes 0 to 10 points off.",
      "Total = the sum of the three lens averages (out of 30) minus the Contrarian's penalty. A split is two Sharks 3 or more points apart on one lens.",
      "Three call-outs are worked out in code: most novel (highest measured novelty index), most practical (highest average of feasibility and viability) and most integrated (the highest lowest-lens average).",
      "Show the scores, the reasons and the splits. Then have a model write a short recommendation.",
      "The human decides: accept the panel's pick, or overrule it and say why.",
    ],
    output: "The evaluations, the ranking, the splits, the recommendation and the human's decision.",
    prompts: ["tank_shark", "tank_recommend"],
  },
  report: {
    inputs: "Everything above.",
    steps: [
      "Draw the plan as three interactive pages (the platform uses Archify, an open-source diagram renderer): a launch plan for the winning idea (pick, print the housing, fit the parts, test in five homes, check the money, list online), an idea map (brief, industries, ideas, with kept ideas and the winner marked) and a journey log of every step.",
      "Write the final report: the winning concept and its lineage, the scores, the three call-outs, the novelty evidence and the matched pair of STL files.",
      "Export the whole process as this skill, with the session as a worked example, and the session and every model call as JSON.",
    ],
    output: "The plan pages, the report, the skill and the data files.",
    prompts: [],
  },
};

type JsonNode = { type?: string; description?: string; enum?: unknown[]; properties?: Record<string, JsonNode>; items?: JsonNode };

/** A zod schema as a nested bullet list of its fields. */
function fieldLines(schema: z.ZodType): string[] {
  const walk = (node: JsonNode, depth: number): string[] =>
    Object.entries(node.properties ?? {}).flatMap(([key, prop]) => {
      const inner = prop.type === "array" ? prop.items : prop;
      const type = prop.enum ? prop.enum.join(" | ") : prop.type === "array" ? `list of ${inner?.type === "object" ? "objects" : `${inner?.type ?? "value"}s`}` : (prop.type ?? "value");
      return [`${"  ".repeat(depth)}- \`${key}\` (${type})${prop.description ? `: ${prop.description}` : ""}`, ...(inner?.properties ? walk(inner, depth + 1) : [])];
    });
  return walk(z.toJSONSchema(schema) as JsonNode, 0);
}

const variablesOf = (pr: PromptText) => [...new Set([...`${pr.system}\n${pr.user}`.matchAll(/\{\{(\w+)\}\}/g)].map((x) => x[1]))];

/** The whole process as one Markdown file another agent can follow. */
const RETIRED = new Set<string>(RETIRED_STAGES.map((x) => x.id));

export function skillMarkdown(s: TankSession, input: SkillInputs): string {
  const L: string[] = [];
  const p = (...lines: string[]) => L.push(...lines, "");
  const description =
    "Generate new AI-native home hardware ideas for an e-commerce store that avoid regression to the mean, and measure whether it worked. A six-stage process: a structured brief, one playful what-if, ideas grouped by industry with the obvious answer shown beside them, printable 3D prototypes, a panel of four simulated Sharks scoring desirability, viability and feasibility, and a plan drawn as interactive diagrams. Use when someone wants product concepts that are measurably different from what a model says when it is simply asked.";

  p("---", "name: synthetic-shark-tank", `description: ${JSON.stringify(description)}`, "---");
  p(`# ${APP_NAME}`);
  p("A language model answers with what is most likely. Ask three different models for a product idea and you get three versions of the same idea. That is regression to the mean. This skill is a procedure that pushes ideas away from that average on purpose, and then measures how far they got.");
  p(`Exported from a working session on ${input.now.slice(0, 10)}. The session is at the end as a worked example.`);
  p(
    "**Read this first**",
    `- The Sharks are simulated cartoon judges. Each one's judging style is modelled on a real investor's public investing record. ${SHARK_DISCLAIMER} A verdict is a starting point for testing with real customers, not proof of a market.`,
    "- Novelty here means measured distance from the baseline ideas. It does not mean the idea will sell.",
    "- This file contains no keys or tokens. Keep model credentials in environment variables on the machine that calls the models, never in a prompt, a log or an export.",
  );

  p("## When to use it");
  p(
    "- Someone wants ideas for a new **physical** product and is worried they will all look like what is already for sale.",
    "- You need evidence that a set of ideas is more varied than the default answer, not only a claim.",
    "- A human should steer the ideas (shuffle, augment, keep) and there should be a record of every step.",
    "- The result should be something to hold: a printable model of the chosen concept next to the obvious design.",
  );
  p("Do not use it for services, apps or content (the 3D stages assume an object), or when one quick idea is enough.");

  p("## What you need");
  p(
    "- Three models from different makers (here Claude, GLM and Kimi). With fewer, run the same lanes on what you have and say so: agreement between rival models is the evidence of the average.",
    "- An embedding model for sentences. If none is available, use a lexical measure and say that you did.",
    "- A CSG kernel (OpenSCAD, CadQuery or a manifold library) to build solids and check that they print.",
    "- A run log: every prompt, model and output is written down so results can be compared.",
  );

  p("## The procedure");
  p("Six stages. Each stage makes one principle visible to the user. Do them in order, and do not skip stage 2.");
  for (const st of STAGES.filter((x) => !RETIRED.has(x.id))) {
    const d = STEPS[st.id];
    p(`### Stage ${st.n}. ${st.title}: ${st.verb.toLowerCase()}`);
    p(`- **Principle made visible:** ${st.principle}`, `- **Inputs:** ${d.inputs}`, `- **Outputs:** ${d.output}`, ...(d.prompts.length ? [`- **Prompts:** ${d.prompts.map((x) => `\`${x}\``).join(", ")}`] : []));
    p(...d.steps.map((step, k) => `${k + 1}. ${step}`));
  }

  p("## The prompts");
  if (!input.prompts.length) p("No prompt files were available when this skill was exported. The procedure above says what each prompt must ask for.");
  else p("These are the prompts the platform used, word for word. Each has a system part and a user part. `{{name}}` marks a variable that is filled in at run time.");
  for (const pr of input.prompts) {
    const vars = variablesOf(pr);
    p(`### \`${pr.id}\` v${pr.version}`);
    if (pr.description) p(md(pr.description));
    p(`Variables: ${vars.length ? vars.map((v) => `\`{{${v}}}\``).join(", ") : "none"}`);
    p("System:", fence(pr.system, "text"));
    p("User:", fence(pr.user, "text"));
  }

  p("## The frameworks");
  p("### Play: March's Technology of Foolishness");
  p("James March argued that sensible organisations also need a technology of foolishness: ways to act before they have a good reason, so that they discover goals they did not know they had. Stage 2 is that idea made small and safe: one playful what-if is chosen before any idea exists. There are four kinds of what-if card:");
  p(
    "| Kind | The card says | What it does |",
    "|---|---|---|",
    "| `goal` | What if the goal were different? | Swaps the obvious aim of the product for a different one. |",
    "| `constraint` | What if a usual limit did not apply? | Drops something the product category takes for granted. |",
    "| `environment` | What if it were used somewhere absurd? | Designs for an extreme setting, then brings back what survives. |",
    "| `borrow` | What if it borrowed from another field? | Takes a working principle from a field that has nothing to do with the product. |",
  );
  p("A fifth kind, `custom`, is the user's own what-if in their own words.");
  p("### The forced distant analogy, after Boden's transformational creativity");
  p("Margaret Boden describes three ways to be creative: combining familiar ideas, exploring a known style, and changing a rule of the style itself (transformational). Asked plainly, a model explores the busiest part of the product category. Forcing it to borrow a working principle from a distant domain changes the space it searches. Three rules: the domain must be far from the product; borrow how the thing works, not how it looks; and say what was borrowed (the `analogy` field) so it can be checked.");
  p("### Desirability, feasibility and viability (design thinking)");
  p("Three questions every option must answer: do people want it, does the money work, and can it be made. These are the only three lenses the Sharks score, each from 1 to 10.");
  p("### The three call-outs");
  p("Worked out in code from the scores and the measured novelty, never by a model: **most novel** (the highest measured novelty index), **most practical** (the highest average of feasibility and viability) and **most integrated** (the best-balanced idea: the highest lowest-lens average, so nothing is weak).");
  p("### The Contrarian rule");
  p(`One Shark is mandatory and has one job: to penalise anything generic or close to the baseline. It is shown the measured novelty index and takes 0 to 10 points off. Total = the sum of the three lens averages (out of ${TOTAL_MAX}) minus that penalty, never below 0. A split is two Sharks 3 or more points apart on one lens.`);
  if (input.frameworks.trim()) p("### The scoring guide the Sharks are given", fence(input.frameworks, "text"));

  p("## The Shark panel");
  p(`Four simulated cartoon judges with their own names. Each one's judging style is modelled on a real investor's public investing record; every deal and rule in a profile is paraphrased from a published source, and the model is told to speak only as the cartoon character. ${SHARK_DISCLAIMER} Each profile below is built from the knowledge graph and given to the model that plays that Shark.`);
  p("| Shark | Role | Looks at | Modelled on |", "|---|---|---|---|", ...TANK_SHARKS.map((sh) => `| ${sh.name} | ${sh.role}${sh.contrarian ? " (mandatory)" : ""} | ${sh.focus} | ${modelledOnLine(sh.id)} |`));
  for (const persona of input.personas) p(`### ${md(persona.name)}, ${md(persona.role)}`, fence(persona.text, "text"));

  p("## How novelty is measured");
  p(
    "- Embedding text for an idea: `name. pitch description Form: form`.",
    "- `dist` = cosine distance from the centre (the mean vector) of the **baseline** ideas.",
    "- `baseline_radius` = the mean `dist` of the baseline ideas: a typical obvious idea.",
    "- `index` = `clamp(round(100 × (dist / baseline_radius − 0.5) / 2.5), 0, 100)`. A typical baseline idea scores 20. An idea three times further out scores 100.",
    "- `diversity` of a set = the mean pairwise cosine distance inside the set. `uplift` = platform diversity ÷ baseline diversity.",
    "- `rarity` = the mean distance to an idea's 3 nearest neighbours among all ideas. Rank 1 is the rarest.",
    "- Reading the index: 60 or more is breaking new ground (the platform highlights it), 35 or less is drifting back to the obvious (shown faded).",
  );

  p("## The shape program and the printability checks");
  p("A shape program is a small, safe CAD language: named parameters (the sliders) and an ordered list of parts.");
  p(
    "- Units are millimetres and degrees.",
    "- Parts are applied in order: `add` joins the part to everything so far, `cut` subtracts it. The first part must be `add`.",
    "- Every number is an expression string that may use parameter keys, `+ - * / ( )` and `min() max() abs() sqrt()`, for example `body_d / 2 - wall`.",
    "- Every shape sits on its base: `at` is the centre of the part's bottom face.",
    "- `rot` is in degrees about that base centre, applied X, then Y, then Z.",
    "- `repeat` greater than 1 makes that many copies spaced evenly around the vertical axis through the origin.",
    "- After building, the solid is centred on X and Y and dropped so its lowest point is at z = 0.",
  );
  p("| Shape | `size` |", "|---|---|", ...SHAPES.map((sh) => `| \`${sh}\` | ${SHAPE_SIZE[sh].meaning} |`));
  p("Blocking checks, all of which must pass for a model to count as printable:", "- a watertight solid with a volume above zero;", "- exactly one connected piece;", "- it fits a 220 × 220 × 250 mm printer;", "- a flat footprint of at least 60 mm² on the print bed.");
  p("Warnings that do not block: more than 15% of the surface overhangs, walls thinner than 1.2 mm, or a footprint that is small for the height.");

  p("## Output schemas");
  const schemas: [string, z.ZodType][] = [
    ["Rule-break cards (stage 2)", CardsOutput],
    ["Personas (stage 2)", PersonasOutput],
    ["A baseline idea (stage 3)", BaselineIdeaOutput],
    ["A platform idea (stage 3)", PlatformIdeaOutput],
    ["A branch idea (stage 3b: iterate, mutate or merge)", BranchIdeaOutput],
    ["A shape program (stage 5)", ShapeProgramOutput],
    ["A Shark's evaluations (stage 6)", SharkEvalOutput],
    ["The recommendation (stage 6)", RecommendationOutput],
  ];
  p("Ask every model for one JSON object with exactly these fields. All fields are required.");
  for (const [title, schema] of schemas) p(`### ${title}`, ...fieldLines(schema));
  p("### The brief (stage 1)", "- `target_user`, `problem`, `context_of_use`, `budget`, `challenge` (strings)", "- `constraints` (list of strings)", "- `provocation`: `id`, `kind`, `title`, `text`, `source`", "- `persona`: `id`, `name`, `world`, `lens`, `source` (or null)");

  p("## The run log");
  p("Write one line for every attempt of every model call: the time, the stage, the model lane, the model id, the prompt id and version, the attempt number, the variables, the full system and user prompt, the raw output, the token counts, the time taken and whether the reply passed its checks. Never write a key or a token into it.");

  p("## Checking a run");
  p("1. Do the platform ideas measurably diverge from the baseline?", "2. Was the play stage quick and fun, or did it feel like a form?", "3. Do the Sharks disagree in useful ways?", "4. Do the 3D models print without manual fixes?");

  // ---- the worked example ----
  p("## Worked example: this session");
  p(`Session \`${s.id}\`, a ${s.mode === "demo" ? "demo run: every model lane returned scripted sample output" : "live run"}.`);
  if (s.brief) {
    p("### The brief", fence(briefText(s.brief), "text"));
    p(`- **Provocation:** ${s.brief.provocation ? `${md(s.brief.provocation.title)} (\`${s.brief.provocation.kind}\`). ${md(s.brief.provocation.text)}` : "none chosen"}`, `- **Persona:** ${s.brief.persona ? `${md(s.brief.persona.name)} (${md(s.brief.persona.world)}). ${md(s.brief.persona.lens)}` : "none chosen"}`);
  } else p("The brief had not been confirmed when this was exported.");
  const m = reportModel(s);
  const domains = s.runs.filter((r) => r.set === "platform" && r.analogy_domains.length);
  p(`- **Forced analogy domains:** ${domains.length ? domains.map((r) => `${providerLabel(r.provider)}: ${r.analogy_domains.map(md).join(", ")}`).join("; ") : "none recorded"}`, `- **Ideas:** ${s.ideas.filter((i) => i.set === "baseline").length} baseline, ${s.ideas.filter((i) => i.set === "platform" && i.op === "generate").length} platform, ${grownIdeas(s).length} grown in the tree.`);
  if (s.novelty) {
    const b = s.novelty.sets.baseline, pl = s.novelty.sets.platform;
    p("### The measured result", `- Baseline diversity: ${f3(b?.diversity)}. Platform diversity: ${f3(pl?.diversity)}.`, `- Uplift: ${s.novelty.uplift === null ? "not measured" : `${s.novelty.uplift.toFixed(2)}×`}. ${m?.novelty?.upliftNote ?? ""}`, `- Engine: \`${md(s.novelty.engine)}\`. ${m?.novelty?.engineNote ?? ""}`);
  }
  if (m) {
    p(`### ${m.crowned ? "The winner" : "The panel's pick (not yet confirmed)"}: ${md(m.idea.name)}`, `*${md(m.idea.pitch)}*`);
    p(md(m.idea.description));
    p(`- **How it was chosen:** ${m.decision.headline} ${md(m.decision.why)}`, ...(m.rank ? [`- **Score:** ${one(m.rank.total)} / ${TOTAL_MAX} (${LENSES.map((l) => `${l.label.toLowerCase()} ${one(m.rank!.lens[l.id])}`).join(", ")}; penalty ${m.rank.penalty}; ${m.rank.ins} in, ${m.rank.outs} out)`] : []), ...(m.control ? [`- **Baseline control:** ${md(m.control.idea.name)}, ${one(m.control.rank.total)} / ${TOTAL_MAX}`] : []), ...(m.novelty ? [`- **Novelty:** ${md(m.novelty.winnerNote)}`] : []));
    p("Lineage:", ...m.lineage.flatMap((st, n) => [`${n + 1}. ${st.kicker}: ${md(st.idea.name)} (${md(stepLine(st))})`, ...st.facts.map((f) => `   - ${f.label}: ${md(f.text)}`)]));
  } else p("The Sharks had not judged a shortlist when this was exported, so there is no winner yet.");
  return L.join("\n");
}
