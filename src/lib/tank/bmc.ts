// Stage 7: the Business Model Canvas for the winning idea, as data and as one printable HTML page.
// Nothing here calls a model. Every box is read from what the session already holds: the brief,
// the idea's own text, the launch plan (price, parts, costs, phases, compliance) and the Sharks'
// open questions. Money figures are the launch plan's rough planning numbers and are labelled so.
// Pure: safe on the server, in the browser and in tests.
import { launchPlan, planMoney } from "./launchPlan";
import { planWinner } from "./plan";
import { readIdea } from "./ideaReading";
import type { TankSession } from "./types";

export const BMC_BLOCKS = [
  "partners",
  "activities",
  "resources",
  "value",
  "relationships",
  "channels",
  "segments",
  "costs",
  "revenue",
] as const;
export type BmcBlockId = (typeof BMC_BLOCKS)[number];

export interface BmcBlock {
  id: BmcBlockId;
  title: string;
  question: string; // the canvas's own prompt for the box
  items: string[];
}

export interface Bmc {
  name: string;
  pitch: string;
  challenge: string;
  blocks: Record<BmcBlockId, BmcBlock>;
  /** What the Sharks left unanswered: the canvas's riskiest guesses, each with the week that tests it. */
  assumptions: string[];
  note: string;
}

const clip = (t: string, n: number) => {
  const s = (t || "").replace(/\s+/g, " ").trim();
  return s.length <= n ? s : `${s.slice(0, n - 1).replace(/[\s,;:.]+\S*$/, "")}…`;
};
const firstSentence = (t: string) => (t || "").replace(/\s+/g, " ").trim().match(/^.*?[.!?](?=\s|$)/)?.[0] ?? clip(t, 160);
const unique = (xs: string[]) => [...new Set(xs.map((x) => x.trim()).filter(Boolean))];

/** The canvas for the session's winning idea, or null when there is no idea to build it on. */
export function bmcModel(s: TankSession): Bmc | null {
  const idea = planWinner(s);
  if (!idea) return null;
  const plan = launchPlan(s, idea);
  const r = readIdea(idea, s);
  const brief = s.brief;
  const money = (n: number) => planMoney(plan, n);
  const priceText = plan.price ? (plan.price.low === plan.price.high ? money(plan.price.target) : `${money(plan.price.target)} (shelf range ${money(plan.price.low)} to ${money(plan.price.high)})`) : null;

  const segments = unique([
    brief?.target_user ? clip(brief.target_user, 220) : "",
    r.who ? `Buyers it names: ${r.who}` : "",
    brief?.context_of_use ? `Used: ${clip(brief.context_of_use, 160)}` : "",
    `First five: the trial homes that match the brief (weeks 3–4)`,
  ]);

  const value = unique([
    idea.pitch,
    brief?.problem ? `Takes away: ${clip(brief.problem, 180)}` : "",
    firstSentence(idea.description),
    plan.ai.capability.length ? `The AI does: ${plan.ai.capability.join(", ")}` : "",
    ...plan.ai.privacy.slice(0, 2),
  ]);

  const channels = unique([
    plan.tasks.find((t) => t.id === "page")?.title ?? "A pre-order page",
    "The trial homes first, then two friends each",
    plan.tasks.find((t) => t.id === "share") ? `Two headlines tested with about ${money(300)} of social ads` : "",
  ]);

  const relationships = unique([
    "Five homes lent a prototype and asked for one message when it helps and one when it annoys",
    "A refundable deposit, not a promise, as proof of interest",
    plan.ai.privacy[0] ?? "",
    "A warranty of at least 12 months and clear returns wording on the store page",
    r.upkeep ? `Refills or upkeep (${r.upkeep}) listed beside the device` : "",
  ]);

  const revenue = unique([
    priceText ? `Device sold at ${priceText}` : "Device sold at the retail price in the brief",
    `Pre-orders: ${plan.launch.preorders} of the ${plan.batch.units}-unit first batch before stock is ordered`,
    plan.bom.margin !== null ? `Rough margin at that price: ${plan.bom.margin}% (planning number, replace with quotes)` : "",
    r.subscription ? "A subscription is mentioned in the idea: price it only after the home trial" : "",
    r.upkeep ? `Refill sales (${r.upkeep})` : "",
  ]);

  const resources = unique([
    ...plan.bom.lines.map((l) => l.part),
    plan.print.size ? `3D-printed housing${plan.print.grams ? `, about ${plan.print.grams} g` : ""} (${plan.print.size})` : "3D-printed housing",
    `Prototype AI: ${clip(plan.ai.prototype, 170)}`,
    "10 recorded test cases that every change is checked against",
  ]);

  const activities = plan.phases.map((p) => `${p.label}: ${clip(p.goal, 110)}`);

  const partners = unique([
    "Two parts and assembly suppliers (quotes in week 5)",
    "Two or three moulders for the housing, or a print shop for the first batch",
    plan.ai.production ? `The AI chip and model supplier: ${clip(plan.ai.production, 130)}` : "",
    plan.compliance[0] ? clip(plan.compliance[0], 150) : "",
    "A courier that accepts the battery paperwork, if it has a battery",
  ].filter((x) => (r.power === "battery" ? true : !/battery paperwork/.test(x))));

  const costs = unique([
    `Landed cost per unit, rough: ${money(plan.bom.landed)} (parts ${money(plan.bom.parts)}, assembly and box ${money(plan.bom.assembly)}, freight and duty ${money(plan.bom.freight)})`,
    plan.bom.ceiling !== null ? `Ceiling: ${money(plan.bom.ceiling)} a unit, a third of the price` : "",
    plan.launch.upfront ? `First batch of ${plan.batch.units}: about ${money(plan.bom.landed * plan.batch.units)} of a ${money(plan.launch.upfront)} budget` : `First batch of ${plan.batch.units} units`,
    "Tooling, certification and the privacy notice come out of what is left of the budget",
  ]);

  const mk = (id: BmcBlockId, title: string, question: string, items: string[]): BmcBlock => ({ id, title, question, items });
  const blocks: Record<BmcBlockId, BmcBlock> = {
    partners: mk("partners", "Key partners", "Who do we need to build and sell it?", partners),
    activities: mk("activities", "Key activities", "What must we do, and in what order?", activities),
    resources: mk("resources", "Key resources", "What do we need to have?", resources),
    value: mk("value", "Value proposition", "What do we give them, and what problem does it solve?", value),
    relationships: mk("relationships", "Customer relationships", "How do we keep each customer?", relationships),
    channels: mk("channels", "Channels", "How do they find it and buy it?", channels),
    segments: mk("segments", "Customer segments", "Who is it for?", segments),
    costs: mk("costs", "Cost structure", "What does it cost to start?", costs),
    revenue: mk("revenue", "Revenue streams", "How does it earn money?", revenue),
  };

  return {
    name: idea.name,
    pitch: idea.pitch,
    challenge: brief?.challenge ?? "",
    blocks,
    assumptions: plan.sharkTests.map((t) => `${t.shark}: ${t.question}`),
    note: "Drawn from this session's brief, the winning idea, the launch plan and the Sharks' open questions. The Sharks are simulated and every money figure is a rough planning number: replace both with real quotes and real customers.",
  };
}

// ---------- the canvas as Markdown ----------

export function bmcMarkdown(m: Bmc, now: string): string {
  const lines = [`# Business Model Canvas: ${m.name}`, "", `_${m.pitch}_`, ""];
  if (m.challenge) lines.push(`**Brief:** ${m.challenge}`, "");
  for (const id of BMC_BLOCKS) {
    const b = m.blocks[id];
    lines.push(`## ${b.title}`, `_${b.question}_`, "", ...b.items.map((i) => `- ${i}`), "");
  }
  if (m.assumptions.length) lines.push("## Riskiest guesses (the Sharks' open questions)", "", ...m.assumptions.map((a) => `- ${a}`), "");
  lines.push(`> ${m.note}`, "", `Exported ${now}.`);
  return lines.join("\n");
}

// ---------- the canvas as one printable HTML page ----------

/**
 * One colour per box, grouped the way the canvas reads: blues and violet for how it is made (left),
 * orange for the value in the middle, pink, teal and green for the customer side (right), red for
 * costs and gold for revenue. `ink` is the heading colour (readable on `tint`), `tint` the background.
 */
export const BMC_COLOURS: Record<BmcBlockId, { ink: string; tint: string }> = {
  partners: { ink: "#6741d9", tint: "#f3f0ff" },
  activities: { ink: "#364fc7", tint: "#edf2ff" },
  resources: { ink: "#1864ab", tint: "#e7f5ff" },
  value: { ink: "#c2410c", tint: "#fff4e6" },
  relationships: { ink: "#c2255c", tint: "#fff0f6" },
  channels: { ink: "#0b7285", tint: "#e3fafc" },
  segments: { ink: "#2b8a3e", tint: "#ebfbee" },
  costs: { ink: "#c92a2a", tint: "#fff5f5" },
  revenue: { ink: "#8a5a00", tint: "#fff9db" },
};

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** A self-contained page (no scripts, no network): open it in a browser, or print it to PDF on one landscape page. */
export function bmcHtml(m: Bmc, now: string): string {
  const box = (id: BmcBlockId, area: string) => {
    const b = m.blocks[id];
    const c = BMC_COLOURS[id];
    return `<section class="box" style="grid-area:${area};--ink:${c.ink};--tint:${c.tint}"><h2>${esc(b.title)}</h2><p class="q">${esc(b.question)}</p><ul>${b.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul></section>`;
  };
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Business Model Canvas: ${esc(m.name)}</title>
<style>
  :root { color-scheme: light; --ink: #14181f; --mute: #5a6270; --line: #c9ced6; --paper: #fbfbf9; --accent: #1f4fd8; }
  * { box-sizing: border-box; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; padding: 24px; background: var(--paper); color: var(--ink); font: 14px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; }
  header { max-width: 1400px; margin: 0 auto 16px; }
  h1 { margin: 0; font-size: 22px; }
  header p { margin: 4px 0 0; color: var(--mute); }
  .canvas { max-width: 1400px; margin: 0 auto; display: grid; gap: 8px;
    grid-template-columns: repeat(10, 1fr);
    grid-template-areas: "kp kp ka ka vp vp cr cr cs cs" "kp kp kr kr vp vp ch ch cs cs" "co co co co co rs rs rs rs rs"; }
  .box { --ink: var(--accent); --tint: #fff; border: 1px solid color-mix(in srgb, var(--ink) 28%, #fff); border-top: 4px solid var(--ink); border-radius: 8px; background: var(--tint); padding: 12px 14px; min-width: 0; }
  .box h2 { margin: 0; font-size: 14px; color: var(--ink); }
  .box li::marker { color: var(--ink); }
  .q { margin: 2px 0 8px; font-size: 12px; color: var(--mute); }
  ul { margin: 0; padding-left: 18px; }
  li { margin: 0 0 5px; overflow-wrap: anywhere; }
  .risks { max-width: 1400px; margin: 12px auto 0; padding: 10px 14px; border: 1px solid #ced4da; border-left: 4px solid #495057; border-radius: 8px; background: #f1f3f5; }
  .risks h2 { font-size: 14px; margin: 0 0 4px; color: #343a40; }
  footer { max-width: 1400px; margin: 12px auto 0; color: var(--mute); font-size: 12px; }
  @media (max-width: 900px) { .canvas { grid-template-columns: 1fr; grid-template-areas: none; } .box { grid-area: auto !important; } }
  @media print { @page { size: A4 landscape; margin: 8mm; } body { padding: 0; font-size: 9.5px; } .box { padding: 6px 8px; break-inside: avoid; } .q { font-size: 8.5px; margin-bottom: 4px; } li { margin-bottom: 2px; } h1 { font-size: 16px; } .box h2 { font-size: 10.5px; } }
</style>
</head>
<body>
<header>
  <h1>Business Model Canvas: ${esc(m.name)}</h1>
  <p>${esc(m.pitch)}</p>
  ${m.challenge ? `<p>Brief: ${esc(m.challenge)}</p>` : ""}
</header>
<main class="canvas">
${box("partners", "kp")}
${box("activities", "ka")}
${box("resources", "kr")}
${box("value", "vp")}
${box("relationships", "cr")}
${box("channels", "ch")}
${box("segments", "cs")}
${box("costs", "co")}
${box("revenue", "rs")}
</main>
${m.assumptions.length ? `<section class="risks"><h2>Riskiest guesses (the Sharks' open questions)</h2><ul>${m.assumptions.map((a) => `<li>${esc(a)}</li>`).join("")}</ul></section>` : ""}
<footer>${esc(m.note)} Exported ${esc(now)}.</footer>
</body>
</html>
`;
}
