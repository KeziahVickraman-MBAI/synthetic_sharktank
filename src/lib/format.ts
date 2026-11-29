// Turns session data into the text that goes into prompt {{variables}}.
import fs from "fs";
import path from "path";
import type { BaselineModel, Idea, IntakeTurn, PathId, Session } from "./schemas";

const readConfig = (file: string) =>
  JSON.parse(fs.readFileSync(path.join(process.cwd(), "config", file), "utf8"));

export interface IntakeConfig {
  A: { label: string; topics: string[] };
  B: { label: string; topics: string[] };
  settings: {
    min_questions: number;
    max_adaptive_questions: number;
    max_probes: number;
    ideas: { NEAR: number; STRETCH: number; FAR: number };
  };
}
export const intakeConfig = (): IntakeConfig => readConfig("intake_topics.json");

export const pathLabel = (p: PathId) => intakeConfig()[p].label;

export function operatorsText(): string {
  const ops: { id: string; definition: string }[] = readConfig("operators.json");
  return ops.map((o) => `- ${o.id}: ${o.definition}`).join("\n");
}

export function transcriptText(turns: IntakeTurn[]): string {
  if (turns.length === 0) return "(no questions asked yet)";
  return turns
    .map(
      (t, i) =>
        `Q${i + 1} [${t.q.is_probe ? `probe on: ${t.q.topic}` : t.q.topic}]: ${t.q.question}\nA${i + 1}: ${t.answer ?? "[skipped]"}`,
    )
    .join("\n\n");
}

/** M2: only insights the person accepted (or edited). Rejected ones never reach later prompts. */
export function insightsText(s: Session): string {
  const kept = (s.discover?.insights ?? []).filter((i) => i.status === "accepted" || i.status === "edited");
  if (kept.length === 0) return "(none)";
  return kept.map((i) => `- ${i.text}`).join("\n");
}

/** M1: the confirmed "How might we" statement, if the module is on. */
export function hmwText(s: Session): string {
  return s.define?.confirmed && s.define.chosen.trim() ? s.define.chosen.trim() : "(no problem statement; aim at the person's overall situation)";
}

export function baselineText(b: BaselineModel): string {
  return [
    `Baseline: ${b.title}`,
    `- customer: ${b.customer}`,
    `- value_proposition: ${b.value_proposition}`,
    `- channel: ${b.channel}`,
    `- revenue_model: ${b.revenue_model}`,
    `- key_resources: ${b.key_resources}`,
    `- partners: ${b.partners}`,
    `- cost_structure: ${b.cost_structure}`,
  ].join("\n");
}

/**
 * Idea as the model sees it. Deliberately leaves out source, starred, version,
 * ids and derived_by, so the model never knows who wrote the idea (blind judging).
 */
export function ideaText(i: Idea): string {
  return [
    `name: ${i.name}`,
    `pitch: ${i.pitch}`,
    `target_customer: ${i.target_customer}`,
    `value_proposition: ${i.value_proposition}`,
    `revenue_model: ${i.revenue_model}`,
    `why_now: ${i.why_now}`,
    `operators: ${i.operators.join(", ") || "(none recorded)"}`,
    `blocks_mutated: ${i.blocks_mutated.join(", ") || "(none recorded)"}`,
    `distance: ${i.distance}`,
    `core_twist: ${i.core_twist}`,
    `riskiest_assumption: ${i.riskiest_assumption}`,
  ].join("\n");
}
