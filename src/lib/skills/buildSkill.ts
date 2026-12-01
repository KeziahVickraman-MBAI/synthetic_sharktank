// Build-skill export: fills fixed templates from session data with plain string
// substitution. No AI call, nothing invented: missing values become "Not captured in session".
import { results } from "../flow";
import type { Session } from "../schemas";
import { SHARKS } from "../../../config/sharks";
import { RUBRIC } from "../../../config/rubric";
import { chosenIdea, STAGE_LABEL } from "./needs";
import { sourceUrl, type Candidate, type SweepBlock } from "./types";

export const MISSING = "Not captured in session";
const MAX_NAME = 64;
const MAX_DESCRIPTION = 999; // "under 1,000 characters"

// ---------- sanitising ----------

/** Single-line field: collapse line breaks, neutralise a bare "---", fill empties. */
export function line(v: unknown): string {
  const t = String(v ?? "").replace(/\s*[\r\n]+\s*/g, " ").replace(/[ \t]+/g, " ").trim();
  if (!t) return MISSING;
  return t === "---" ? "- - -" : t;
}
/** Table cell: single line, with "|" escaped. */
export const cell = (v: unknown) => line(v).replace(/\|/g, "\\|");
/** Text from third-party skills: plain text only (no markdown links, code, HTML or table breaks). */
export const untrusted = (v: unknown, max = 160) => {
  const t = line(v).replace(/[<>`[\]|*_#]/g, " ").replace(/\s+/g, " ").trim();
  return t.length > max ? t.slice(0, max - 1) + "…" : t;
};
/** YAML-safe plain scalar for the frontmatter description. */
const yamlSafe = (t: string) => t.replace(/:(\s)/g, " -$1").replace(/\s#/g, " ").replace(/[<>]/g, "");

const isoDate = (d = new Date()) => d.toISOString().slice(0, 10);

// ---------- name and description ----------

export function defaultSlug(productName: string): string {
  const base = productName
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return `${base.slice(0, MAX_NAME - "-build".length).replace(/-$/, "")}-build`;
}

export function validateSlug(slug: string): string | null {
  if (!slug) return "Name is required.";
  if (slug.length > MAX_NAME) return `Name must be ${MAX_NAME} characters or fewer (now ${slug.length}).`;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return "Use only lowercase letters, numbers and single hyphens (no leading or trailing hyphen).";
  if (/anthropic|claude/.test(slug)) return 'Skill names cannot contain "anthropic" or "claude".';
  return null;
}

export function validateDescription(d: string): string | null {
  if (!d.trim()) return "Description is required.";
  if (d.length > MAX_DESCRIPTION) return `Description must be under 1,000 characters (now ${d.length}).`;
  if (/[<>]/.test(d)) return "Description cannot contain < or >.";
  if (/[\r\n]/.test(d)) return "Description must be a single line.";
  return null;
}

export function defaultDescription(s: Session): string {
  const name = line(chosenIdea(s)?.name);
  const build = (summary: string) =>
    yamlSafe(
      `Build plan and full ideation context for ${name}, a new product for ${summary}. Use this skill whenever the user works on ${name} in any way, including validating demand, writing specs or supplier briefs, costing, listings, pre-orders, packaging, or launch planning, even if they don't name the product.`,
    );
  // Seller summary: the first sentence of "What do you sell now, and to whom?", trailing
  // punctuation removed; "We sell X" becomes "a seller of X".
  const first = (s.answers.q1 ?? "").split(/(?<=[.!?])\s|\n/)[0] ?? "";
  let summary = line(first.replace(/[.!?\s]+$/, ""));
  if (summary !== MISSING) {
    summary = summary.replace(/^(we|i)\s+(sell|make|run)\s+/i, "");
    summary = /^(a|an|the|our|my)\s/i.test(summary) ? summary : `a seller of ${summary}`;
  }
  // Truncate the seller summary first if the description is too long.
  while (build(summary).length > MAX_DESCRIPTION && summary.length > 20) summary = summary.slice(0, summary.length - 20).trimEnd() + "…";
  return build(summary).slice(0, MAX_DESCRIPTION);
}

// ---------- templates ----------

// The SKILL.md template, verbatim from the revision brief.
const SKILL_TEMPLATE = `---
name: {{slug}}
description: {{description}}
---

# {{product_name}}: build skill

Exported on {{export_date}} from an AI-assisted ideation session ({{session_id}}). This is the source of truth for what has been decided. Do not re-ideate the product unless the user asks.

## The product
- One-line pitch: {{pitch}}
- Target customer: {{target_customer}}
- Problem it solves: {{problem}}
- Difference from existing listings: {{differentiation}}
- Rough price point: {{price_point}}
- Ideation method: {{ideation_method}}

## The seller
- Current business and customers: {{q1}}
- Best-seller price range: {{q2}}
- Unmet customer requests: {{q3}}
- Sourcing setup: {{q4}}
- What counts as a win: {{q5}}
- Constraints and off-limits: {{q6}}
- Confirmed problem statement: {{problem_statement}}

## Shark Panel verdict (summary)
Panel score: {{total_score}} / 45. Full scores and verdicts: references/shark-panel.md.

Recommendation: {{recommendation_paragraph}}
User decision: {{accepted_or_overridden}}.
[IF OVERRIDE] Reason given: {{override_reason}}

Open questions from the Sharks (see references/assumptions.md):
- {{question_1}}
- {{question_2}}
- {{question_3}}

## How to work on this product
Work through these stages in order. At the end of each stage, show the output and get the user's go-ahead before moving on. The user makes every decision; you draft, check and flag.

1. Resolve the open questions. Turn each into a testable assumption, ranked by risk (references/assumptions.md).
   [IF SWEPT] Helper skill: {{helper_stage_1}}
2. Validate demand before spending the budget. Design a small test (pre-order page, waitlist or Wizard-of-Oz demo) with a success threshold agreed with the user in advance.
   [IF SWEPT] Helper skill: {{helper_stage_2}}
3. Write the product spec: features, components and materials, packaging, and what is out of scope for version 1.
   [IF SWEPT] Helper skill: {{helper_stage_3}}
4. Draft a supplier/OEM brief (RFQ) from the spec for the user's current suppliers.
   [IF SWEPT] Helper skill: {{helper_stage_4}}
5. Check unit economics with real quotes: landed cost, platform fees, shipping, returns allowance, and margin at the target price.
   [IF SWEPT] Helper skill: {{helper_stage_5}}
6. Prepare launch assets: marketplace listing, product page, and a launch timeline within the stated budget.
   [IF SWEPT] Helper skill: {{helper_stage_6}}

[IF SWEPT] Helper skills are optional. If one is not installed, do the stage without it. Details and source links: references/skill-map.md.

[IF SWEPT] ## Gaps needing a person or expert
[IF SWEPT] {{gaps_list}}

## Rules
- The prices, scores and claims above are early AI-assisted estimates from an ideation session, not market data. Label them as estimates and ask the user to verify before relying on them.
- Respect the seller's constraints. If a step would break one, say so and offer an alternative.
- Flag regulatory, safety or certification questions for this product category and the seller's market, and recommend checking with the relevant authority rather than giving a definitive answer.
- Keep the Sharks' concerns visible and revisit them at stages 2 and 5.
`;

function fill(template: string, vars: Record<string, string>, flags: { SWEPT: boolean; OVERRIDE: boolean }): string {
  const out = template
    .split("\n")
    .flatMap((l) => {
      const m = l.match(/^(\s*)\[IF (SWEPT|OVERRIDE)\] ?(.*)$/);
      if (!m) return [l];
      return flags[m[2] as "SWEPT" | "OVERRIDE"] ? [m[1] + m[3]] : [];
    })
    .join("\n")
    .replace(/\{\{(\w+)\}\}/g, (_, k) => (k in vars && vars[k] ? vars[k] : MISSING))
    .replace(/\n{3,}/g, "\n\n");
  // Safety net: never ship a raw placeholder or marker.
  return out.replace(/\{\{\w+\}\}/g, MISSING).replace(/\[IF [A-Z]+\] ?/g, "");
}

export interface ExportOptions {
  slug: string;
  description: string;
  swept: boolean; // sweep run and confirmed
}

export interface ExportFile {
  path: string; // inside the skill folder
  content: string;
}

const helperLine = (c: Candidate | undefined, name: string) =>
  c ? `${untrusted(c.name, 64)} (${untrusted(c.description)})` : untrusted(name, 64);

export function buildFiles(s: Session, opt: ExportOptions): ExportFile[] {
  const idea = chosenIdea(s);
  if (!idea || !s.panel || !s.gate3) throw new Error("Finish Gate 3 before exporting.");
  const ranked = results(s);
  const mine = ranked.find((r) => r.idea.id === idea.id);
  const rec = s.ideas.find((i) => i.id === s.panel!.recommendation.idea_id);
  const override = s.gate3.decision === "override";
  const evals = SHARKS.map((sh) => s.panel!.evaluations.find((e) => e.idea_id === idea.id && e.shark_id === sh.id));
  const sweep = opt.swept ? s.sweep ?? null : null;

  const vars: Record<string, string> = {
    slug: opt.slug,
    description: opt.description,
    product_name: line(idea.name),
    export_date: isoDate(),
    session_id: s.id,
    pitch: line(idea.pitch),
    target_customer: line(idea.target_customer),
    problem: line(idea.problem_solved),
    differentiation: line(idea.differentiation),
    price_point: line(idea.price_point),
    ideation_method: line(idea.method_detail ? `${idea.method}: ${idea.method_detail}` : idea.method),
    q1: line(s.answers.q1),
    q2: line(s.answers.q2),
    q3: line(s.answers.q3),
    q4: line(s.answers.q4),
    q5: line(s.answers.q5),
    q6: line(s.answers.q6),
    problem_statement: line(s.problem.confirmed ? s.problem.text : ""),
    total_score: mine ? mine.total.toFixed(1) : MISSING,
    recommendation_paragraph: line(
      override && rec ? `The Panel recommended ${rec.name}, not this product. ${s.panel.recommendation.rationale}` : s.panel.recommendation.rationale,
    ),
    accepted_or_overridden: override
      ? `Overrode the Panel's recommendation (${line(rec?.name)}) and chose ${line(idea.name)}`
      : "Accepted the Panel's recommendation",
    override_reason: line(s.gate3.reason),
    question_1: line(evals[0]?.question),
    question_2: line(evals[1]?.question),
    question_3: line(evals[2]?.question),
  };

  if (sweep) {
    for (const stage of [1, 2, 3, 4, 5, 6] as const) {
      const picks = sweep.decisions
        .filter((d) => d.decision === "skill" && sweep.needs.find((n) => n.id === d.need_id)?.stage === stage)
        .map((d) => helperLine((sweep.candidates[d.need_id] ?? []).find((c) => sourceUrl(c) === d.skill_url || c.name === d.skill), d.skill ?? ""));
      vars[`helper_stage_${stage}`] = picks.length ? [...new Set(picks)].join("; ") : "None selected";
    }
    const gaps = sweep.decisions
      .filter((d) => d.decision === "expert")
      .map((d) => sweep.needs.find((n) => n.id === d.need_id))
      .filter(Boolean)
      .map((n) => `- ${line(n!.name)} (stage ${n!.stage}: ${STAGE_LABEL[n!.stage]})`);
    vars.gaps_list = gaps.length ? gaps.join("\n") : "- None";
  }

  const files: ExportFile[] = [
    { path: "SKILL.md", content: fill(SKILL_TEMPLATE, vars, { SWEPT: !!sweep, OVERRIDE: override }) },
    { path: "references/shark-panel.md", content: sharkPanelMd(s, idea.id) },
    { path: "references/assumptions.md", content: assumptionsMd(s, idea.id) },
  ];
  if (sweep) files.push({ path: "references/skill-map.md", content: skillMapMd(sweep) });
  return files;
}

// ---------- reference files ----------

function sharkPanelMd(s: Session, ideaId: string): string {
  const idea = s.ideas.find((i) => i.id === ideaId)!;
  const evals = SHARKS.map((sh) => ({ sh, e: s.panel!.evaluations.find((x) => x.idea_id === ideaId && x.shark_id === sh.id) }));
  const ranked = results(s);
  const mine = ranked.find((r) => r.idea.id === ideaId);
  const head = `| Criterion | ${evals.map(({ sh }) => cell(`${sh.name} (${sh.role})`)).join(" | ")} |`;
  const sep = `|---|${evals.map(() => "---").join("|")}|`;
  const rows = RUBRIC.map((c) => `| ${cell(`${c.id} ${c.label}`)} | ${evals.map(({ e }) => (e ? String(e.scores[c.id]) : MISSING)).join(" | ")} |`);
  const groupRows = (["Desirability", "Viability", "Feasibility"] as const).map((g) => {
    const ids = RUBRIC.filter((c) => c.group === g).map((c) => c.id);
    return `| **${g} (/15)** | ${evals.map(({ e }) => (e ? String(ids.reduce((n, id) => n + e.scores[id], 0)) : MISSING)).join(" | ")} |`;
  });
  const verdicts = evals
    .map(({ sh, e }) => `### ${sh.name}, ${sh.role}\n\n${line(e?.verdict)}\n\nOpen question: ${line(e?.question)}`)
    .join("\n\n");
  const others = ranked.filter((r) => r.idea.id !== ideaId);
  const otherTable = others.length
    ? [
        "| Idea | D /15 | V /15 | F /15 | Total /45 |",
        "|---|---|---|---|---|",
        ...others.map((r) => `| ${cell(r.idea.name)} | ${r.groups.Desirability.toFixed(1)} | ${r.groups.Viability.toFixed(1)} | ${r.groups.Feasibility.toFixed(1)} | ${r.total.toFixed(1)} |`),
      ].join("\n")
    : "No other ideas were judged in this session.";

  return `# Shark Panel: ${line(idea.name)}

Session ${s.id}, exported ${isoDate()}. Each Shark scored every criterion from 1 to 5. Group scores below are per Shark; the panel score averages the three Sharks (D, V and F out of 15, total out of 45). These are early AI-assisted estimates, not market data.

Panel score: ${mine ? `D ${mine.groups.Desirability.toFixed(1)} · V ${mine.groups.Viability.toFixed(1)} · F ${mine.groups.Feasibility.toFixed(1)} · total ${mine.total.toFixed(1)} / 45` : MISSING}

## Scores (DVF rubric)

${head}
${sep}
${rows.join("\n")}
${groupRows.join("\n")}

## Verdicts and open questions

${verdicts}

## Ideas not chosen

${otherTable}
`;
}

function assumptionsMd(s: Session, ideaId: string): string {
  const idea = s.ideas.find((i) => i.id === ideaId)!;
  const qs = SHARKS.map((sh) => s.panel!.evaluations.find((x) => x.idea_id === ideaId && x.shark_id === sh.id)?.question).filter(Boolean) as string[];
  // Deterministic rewrite of a question as an assumption statement (no AI).
  const asStatement = (q: string) => `${line(q).replace(/\?+$/, "")}: we assume the answer supports launching ${line(idea.name)}.`;
  return `# Assumptions to test: ${line(idea.name)}

One row per open question from the Shark Panel. The empty columns are deliberate: fill them in with Claude at stage 1, then record results as tests come back.

| Assumption | Risk if wrong | How to test | Success threshold | Result |
|---|---|---|---|---|
${qs.length ? qs.map((q) => `| ${cell(asStatement(q))} |  |  |  |  |`).join("\n") : `| ${MISSING} |  |  |  |  |`}
`;
}

const DECISION_LABEL = { skill: "Use helper skill", build_skill: "Handle in build skill", expert: "Needs a person/expert", dropped: "Dropped" } as const;

function skillMapMd(sweep: SweepBlock): string {
  const rows = [...sweep.needs]
    .sort((a, b) => a.stage - b.stage)
    .map((n) => {
      const d = sweep.decisions.find((x) => x.need_id === n.id);
      const c = d?.decision === "skill" ? (sweep.candidates[n.id] ?? []).find((x) => sourceUrl(x) === d.skill_url || x.name === d.skill) : undefined;
      const scripts = c ? (c.has_scripts === "unknown" ? "Scripts unknown" : c.has_scripts ? "Contains scripts" : "No scripts") : "–";
      return `| ${n.stage} | ${cell(n.name)} | ${d ? DECISION_LABEL[d.decision] : MISSING} | ${c ? cell(untrusted(c.name, 64)) : "–"} | ${c ? cell(untrusted(c.description)) : "–"} | ${c ? sourceUrl(c) : "–"} | ${c ? cell(c.licence) : "–"} | ${scripts} |`;
    });
  return `# Skill map

Helper skills chosen for each build need (${sweep.mode === "cached" ? `cached index, updated ${sweep.index_version}` : sweep.mode === "live" ? `live GitHub sweep, ${sweep.searched_at ?? ""}` : `live sweep unavailable, cached index updated ${sweep.index_version}`}). Confirmed ${sweep.confirmed_at?.slice(0, 10) ?? MISSING}.

| Stage | Need | Decision | Skill name | Description | Source URL | Licence | Scripts flag |
|---|---|---|---|---|---|---|---|
${rows.join("\n")}

Install helper skills separately from their source links after reading them. Nothing in this folder is copied from third-party skills.
`;
}
