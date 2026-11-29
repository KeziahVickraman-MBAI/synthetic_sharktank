// Business Model Mutation, step 2: mutate the baseline into ideas spread
// across NEAR / STRETCH / FAR, aimed at the chosen "How might we" statement (M1),
// informed by confirmed insights (M2), with desirability-only rules (M4).
// Also puts the user's own idea (if any) into the pool.
import type { NextRequest } from "next/server";
import { getSession, saveSession } from "@/lib/store";
import { callClaude, moduleRule } from "@/lib/llm";
import { handle } from "@/lib/api";
import { IdeasOutput } from "@/lib/schemas";
import { baselineText, hmwText, insightsText, intakeConfig, operatorsText, pathLabel } from "@/lib/format";
import { feasibilityTerms } from "@/lib/metrics";
import { makeIdea } from "@/lib/ideas";

export async function POST(req: NextRequest) {
  return handle(async () => {
    const { id } = (await req.json()) as { id: string };
    const s = getSession(id);
    if (!s.baseline) throw new Error("Generate the baseline model first.");

    const want = intakeConfig().settings.ideas;
    const total = want.NEAR + want.STRETCH + want.FAR;

    const out = await callClaude({
      session: s,
      stage: "generation",
      phase: "develop",
      promptId: "mutate_generate",
      effort: "high",
      schema: IdeasOutput,
      vars: {
        path_label: `${s.path === "A" ? "Path A" : "Path B"}: ${pathLabel(s.path)}`,
        summary: s.intake.summary,
        baseline: baselineText(s.baseline),
        operators: operatorsText(),
        count_total: String(total),
        count_near: String(want.NEAR),
        count_stretch: String(want.STRETCH),
        count_far: String(want.FAR),
        hmw: hmwText(s),
        insights: insightsText(s),
        desirability_rule: moduleRule(s, "desirability_only"),
      },
      // M4 evidence: which ideas still use feasibility / viability language.
      annotate: (d) => ({
        feasibility_terms: d.ideas
          .map((i) => ({ idea: i.name, terms: feasibilityTerms(i) }))
          .filter((x) => x.terms.length > 0),
      }),
      check: (d) => {
        const n = (lvl: string) => d.ideas.filter((i) => i.distance === lvl).length;
        if (d.ideas.length !== total) return `expected ${total} ideas, got ${d.ideas.length}`;
        if (n("NEAR") !== want.NEAR || n("STRETCH") !== want.STRETCH || n("FAR") !== want.FAR)
          return `expected ${want.NEAR} NEAR / ${want.STRETCH} STRETCH / ${want.FAR} FAR, got ${n("NEAR")} / ${n("STRETCH")} / ${n("FAR")}`;
        return null;
      },
    });

    for (const fields of out.ideas) s.ideas.push(makeIdea(fields, "platform", { technique: s.technique ?? "mutation" }));

    // The user's own idea from intake enters the pool once, as a human idea.
    const ownText = s.intake.own_idea_text.trim();
    if (s.intake.has_own_idea && ownText && !s.ideas.some((i) => i.source === "human")) {
      s.ideas.push(
        makeIdea(
          {
            name: "My own idea",
            pitch: ownText,
            target_customer: "",
            value_proposition: "",
            revenue_model: "",
            why_now: "",
            operators: [],
            blocks_mutated: [],
            mutation_note: "",
            distance: "UNSET",
            core_twist: "",
            riskiest_assumption: "",
          },
          "human",
        ),
      );
    }

    saveSession(s);
    return s;
  });
}
