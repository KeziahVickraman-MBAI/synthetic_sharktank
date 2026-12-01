// Turns session data into the text that goes into prompt {{variables}}.
import { QUESTIONS, type Answers } from "../../config/questions";
import { RUBRIC } from "../../config/rubric";
import type { IdeaFields } from "./schemas";

export function sellerText(a: Answers): string {
  return QUESTIONS.map((q) => `- ${q.label} ${a[q.id]?.trim() || "(not answered)"}`).join("\n");
}

/**
 * Ideas as the model sees them: numbered, content only. Never includes who
 * produced the idea (AI, operator or participant), so the Sharks judge blind
 * and all three test conditions are judged on identical terms.
 */
export function ideasText(ideas: IdeaFields[]): string {
  return ideas
    .map((i, n) =>
      [
        `Idea ${n + 1}`,
        `name: ${i.name}`,
        `pitch: ${i.pitch}`,
        `target_customer: ${i.target_customer}`,
        `problem_solved: ${i.problem_solved}`,
        `differentiation: ${i.differentiation}`,
        `price_point: ${i.price_point}`,
      ].join("\n"),
    )
    .join("\n\n");
}

export function rubricText(): string {
  return RUBRIC.map(
    (c) => `${c.id} (${c.group}) ${c.label}: 1 = ${c.anchors[1]} 3 = ${c.anchors[3]} 5 = ${c.anchors[5]}`,
  ).join("\n");
}
