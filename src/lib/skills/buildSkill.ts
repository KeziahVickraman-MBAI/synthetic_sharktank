// Build-skill export: fills fixed templates from session data with plain string
// substitution. No AI call, nothing invented: missing values become "Not captured in session".
import { kickoffReference, buildPlanReference } from "./kickoff";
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


const isoDate = (d = new Date()) => d.toISOString().slice(0, 10);

// ---------- name and description ----------

export function defaultSlug(productName: string): string {
  const base = productName
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return `${(base || "product").slice(0, MAX_NAME - "-build".length).replace(/-$/, "")}-build`;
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
  return `Kick off validation and a first build for ${line(chosenIdea(s)?.name).slice(0,160)}. Use when turning this chosen product into a scoped specification, prototype, supplier brief, cost model or pilot plan. Includes seller constraints and Shark feedback; not for unrelated products.`;
}

// ---------- templates ----------

// The SKILL.md template, verbatim from the revision brief.
const SKILL_TEMPLATE = `---
name: {{slug}}
description: {{description}}
---

# {{product_name}}: builder kickoff skill

Exported on {{export_date}} from an AI-assisted ideation session ({{session_id}}). This records the selected direction, not proof of product feasibility or demand. Do not re-ideate the product unless the user asks.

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

## First response and execution
Read [kickoff context](references/kickoff.md), [work packages](references/build-plan.md), and [risk tests](references/assumptions.md). Produce an initial version-1 scope, risk-ranked validation plan and first three work packages immediately. Ask only questions that block progress; do not repeat the discovery questionnaire.

Create PRODUCT-SPEC.md, VALIDATION-PLAN.md, BUILD-PLAN.md and DECISIONS.md as the initial working artifacts. Distinguish session facts, user decisions, proposed requirements and unknowns. Each task needs a deliverable, dependency and acceptance check. Keep external actions within the user's actual authorization.

## How to work on this product
Follow the dependencies in the work packages. Continue reversible drafting; obtain decisions when scope, evidence or external commitments require them.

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
  if (!idea || !s.panel || !s.gate3) throw new Error("Choose your product before exporting.");
  const error = validateSlug(opt.slug) || validateDescription(opt.description);
  if (error) throw new Error(error);
  const ranked = results(s);
  const mine = ranked.find((r) => r.idea.id === idea.id);
  const rec = s.ideas.find((i) => i.id === s.panel!.recommendation.idea_id);
  const override = s.gate3.decision === "override";
  const evals = SHARKS.map((sh) => s.panel!.evaluations.find((e) => e.idea_id === idea.id && e.shark_id === sh.id));
  const sweep = opt.swept ? s.sweep ?? null : null;

  const vars: Record<string, string> = {
    slug: opt.slug,
    description: JSON.stringify(opt.description),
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
    { path: "references/kickoff.md", content: kickoffReference(s, idea) },
    { path: "references/build-plan.md", content: buildPlanReference(s, idea) },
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
  const idea = s.ideas.find(i => i.id === ideaId)!;
  const tests = {
    ecommerce: { method: "Compare competing listings and test a prototype proposition with target buyers; record alternatives, objections and purchase intent.", evidence: "Competitor sources, participant notes and observed preference", risk: "The product may not stand out enough for customers to switch." },
    opsfin: { method: "Draft an RFQ for the existing sourcing setup; obtain authorised supplier quotes and test a cost model under price, volume and freight changes.", evidence: "Supplier quotations, BOM assumptions and margin sensitivity model", risk: "Cost, reliability or fulfilment constraints may make the product unviable." },
    market: { method: "Run a small user task or repeat-use prototype trial with the target customer; observe actual use and record barriers to continued use.", evidence: "Observed task outcomes, repeat-use notes and customer objections", risk: "Initial interest may not translate into sustained demand." },
  };
  return `# Validation backlog: ${line(idea.name)}

Proposed tests, not completed research. Questions remain open; do not assume favourable answers. Target customer: ${line(idea.target_customer)}. Proposed price: ${line(idea.price_point)}. Seller constraints: ${line(s.answers.q6)}.

${SHARKS.map((sh, i) => {
  const e = s.panel!.evaluations.find(x => x.idea_id === ideaId && x.shark_id === sh.id);
  const t = tests[sh.id];
  return `## A${i + 1} — ${sh.name}: ${sh.role}
- Open question: ${line(e?.question)}
- Risk if unresolved: ${t.risk}
- Proposed test: ${t.method} Adapt the test to answer this exact question rather than substituting a generic survey.
- Evidence required: ${t.evidence}.
- Decision rule: proceed only when evidence answers the question and meets the seller's constraints; otherwise revise or stop. Agree a measurable threshold before collecting evidence; it is not captured in the session.
- Owner: builder drafts; seller or relevant specialist runs/approves the real-world test.
- Status: untested. Evidence and result: not yet collected.`;
}).join("\n\n")}

## Prioritisation
Rank by severity if wrong and uncertainty. Start with risks that could invalidate demand, safety, feasibility or the budget. The order above identifies judges, not a validated risk ranking. Estimate effort and a test-spend cap with the seller before execution.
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
