// M1 "How might we" framing (Define). Drafts 2-3 problem statements from the
// summary and confirmed insights. The user picks one, edits it, or writes their own
// (PATCH /api/session, action hmw_choose). Generation then targets that statement.
import type { NextRequest } from "next/server";
import { getSession, saveSession } from "@/lib/store";
import { callClaude } from "@/lib/llm";
import { handle } from "@/lib/api";
import { HmwOutput } from "@/lib/schemas";
import { insightsText, pathLabel } from "@/lib/format";
import { isActive } from "@/lib/diamond";

export async function POST(req: NextRequest) {
  return handle(async () => {
    const { id } = (await req.json()) as { id: string };
    const s = getSession(id);
    if (!isActive(s, "hmw_framing")) throw new Error("The hmw_framing module is off for this session.");
    if (!s.intake.summary_confirmed) throw new Error("Confirm the Intake Summary first.");
    if (isActive(s, "observations_insights") && !s.discover?.confirmed) throw new Error("Confirm the insights first.");

    const out = await callClaude({
      session: s,
      stage: "define",
      phase: "define",
      promptId: "hmw_draft",
      effort: "medium",
      schema: HmwOutput,
      vars: { path_label: pathLabel(s.path), summary: s.intake.summary, insights: insightsText(s) },
      check: (d) => {
        if (d.statements.length < 2 || d.statements.length > 3) return "give 2 or 3 statements";
        const bad = d.statements.find((st) => !/^how might we\b/i.test(st.text.trim()));
        if (bad) return `every statement must start with "How might we": "${bad.text}"`;
        return null;
      },
    });

    s.define = { drafts: out.statements, chosen: "", chosen_from: null, edited: false, confirmed: false };
    saveSession(s);
    return s;
  });
}
