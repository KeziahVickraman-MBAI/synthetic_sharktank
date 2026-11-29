// Business Model Mutation, step 1: describe the baseline as 7 building blocks.
import type { NextRequest } from "next/server";
import { getSession, saveSession } from "@/lib/store";
import { callClaude } from "@/lib/llm";
import { handle } from "@/lib/api";
import { BaselineModelOutput } from "@/lib/schemas";
import { pathLabel } from "@/lib/format";
import { currentStep } from "@/lib/diamond";

export async function POST(req: NextRequest) {
  return handle(async () => {
    const { id } = (await req.json()) as { id: string };
    const s = getSession(id);
    if (currentStep(s) !== "ideas") throw new Error("Finish the earlier steps (summary, insights, problem statement) first.");
    s.baseline = await callClaude({
      session: s,
      stage: "generation",
      phase: "develop",
      promptId: "baseline_blocks",
      schema: BaselineModelOutput,
      vars: {
        path_label: `${s.path === "A" ? "Path A" : "Path B"}: ${pathLabel(s.path)}`,
        summary: s.intake.summary,
      },
    });
    saveSession(s);
    return s;
  });
}
