// Card actions "push further" and "make more practical".
// The result is a NEW idea (version + 1) linked to its parent; the parent is kept.
import type { NextRequest } from "next/server";
import { getSession, saveSession } from "@/lib/store";
import { callClaude, moduleRule } from "@/lib/llm";
import { handle } from "@/lib/api";
import { IdeaFieldsOutput } from "@/lib/schemas";
import { baselineText, hmwText, ideaText, operatorsText } from "@/lib/format";
import { isActive } from "@/lib/diamond";
import { feasibilityTerms } from "@/lib/metrics";
import { makeIdea } from "@/lib/ideas";

const PROMPTS = { push_further: "idea_push_further", make_practical: "idea_make_practical" };

export async function POST(req: NextRequest) {
  return handle(async () => {
    const { id, ideaId, mode } = (await req.json()) as {
      id: string;
      ideaId: string;
      mode: keyof typeof PROMPTS;
    };
    if (!(mode in PROMPTS)) throw new Error("mode must be push_further or make_practical");
    const s = getSession(id);
    const parent = s.ideas.find((i) => i.id === ideaId);
    if (!parent) throw new Error("Idea not found");
    if (!s.baseline) throw new Error("No baseline model in this session");
    // M4: practicality is a feasibility move, so it waits for the converge (Deliver) phase.
    if (mode === "make_practical" && isActive(s, "desirability_only"))
      throw new Error("Desirability-only mode is on: 'make more practical' is saved for the Deliver phase.");

    const fields = await callClaude({
      session: s,
      stage: "generation",
      phase: "develop",
      promptId: PROMPTS[mode],
      schema: IdeaFieldsOutput,
      vars: {
        summary: s.intake.summary,
        baseline: baselineText(s.baseline),
        idea: ideaText(parent),
        operators: operatorsText(),
        hmw: hmwText(s),
        desirability_rule: moduleRule(s, "desirability_only"),
      },
      annotate: (d) => ({ feasibility_terms: feasibilityTerms(d) }),
    });

    const source = parent.source === "human" || parent.source === "hybrid" ? "hybrid" : parent.source;
    s.ideas.push(
      makeIdea(fields, source, {
        version: parent.version + 1,
        parent_id: parent.id,
        derived_by: mode,
        technique: parent.technique ?? null,
      }),
    );
    saveSession(s);
    return s;
  });
}
