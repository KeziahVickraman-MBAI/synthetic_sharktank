// Writes the editable Intake Summary from the interview.
// The user's own idea is deliberately NOT included, so AI generation is not
// anchored on it (keeps the human vs AI comparison clean).
import type { NextRequest } from "next/server";
import { getSession, saveSession } from "@/lib/store";
import { callClaude } from "@/lib/llm";
import { handle } from "@/lib/api";
import { IntakeSummaryOutput } from "@/lib/schemas";
import { pathLabel, transcriptText } from "@/lib/format";

export async function POST(req: NextRequest) {
  return handle(async () => {
    const { id } = (await req.json()) as { id: string };
    const s = getSession(id);
    const out = await callClaude({
      session: s,
      stage: "intake",
      phase: "discover",
      promptId: "intake_summary",
      effort: "low",
      schema: IntakeSummaryOutput,
      vars: { path_label: pathLabel(s.path), transcript: transcriptText(s.intake.turns) },
    });
    s.intake.summary = out.summary;
    s.intake.summary_confirmed = false;
    saveSession(s);
    return s;
  });
}
