// M2 Observations vs insights (Discover, end of intake).
// Splits what the person said (observations) from what it might mean (insights).
// The user then accepts, edits or rejects each insight (PATCH /api/session).
import type { NextRequest } from "next/server";
import { getSession, newId, saveSession } from "@/lib/store";
import { callClaude } from "@/lib/llm";
import { handle } from "@/lib/api";
import { ObservationsInsightsOutput } from "@/lib/schemas";
import { pathLabel, transcriptText } from "@/lib/format";
import { isActive } from "@/lib/diamond";

export async function POST(req: NextRequest) {
  return handle(async () => {
    const { id } = (await req.json()) as { id: string };
    const s = getSession(id);
    if (!isActive(s, "observations_insights")) throw new Error("The observations_insights module is off for this session.");
    if (!s.intake.summary_confirmed) throw new Error("Confirm the Intake Summary first.");

    const out = await callClaude({
      session: s,
      stage: "insights",
      phase: "discover",
      promptId: "observations_insights",
      effort: "medium",
      schema: ObservationsInsightsOutput,
      vars: { path_label: pathLabel(s.path), transcript: transcriptText(s.intake.turns), summary: s.intake.summary },
      check: (d) => {
        if (d.observations.length < 3) return "give at least 3 observations";
        if (d.insights.length < 2 || d.insights.length > 6) return "give 2 to 6 insights";
        const bad = d.insights.find((i) => i.based_on.length === 0 || i.based_on.some((n) => n < 1 || n > d.observations.length));
        if (bad) return `insight "${bad.text}" must cite observation numbers between 1 and ${d.observations.length}`;
        return null;
      },
    });

    s.discover = {
      observations: out.observations,
      insights: out.insights.map((i) => ({ id: newId("ins"), text: i.text, original: i.text, based_on: i.based_on, status: "pending" })),
      confirmed: false,
    };
    saveSession(s);
    return s;
  });
}
