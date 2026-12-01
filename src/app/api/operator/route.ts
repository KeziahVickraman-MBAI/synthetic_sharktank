// Wizard-of-Oz operator actions: fill a pending slot, switch a session's source,
// or hand the pending slot to the AI.
import type { NextRequest } from "next/server";
import { z } from "zod";
import { loadSession, saveSession } from "@/lib/store";
import { handle } from "@/lib/api";
import { fillIdeas, fillPanel, fillRegen, logEvent, runAI } from "@/lib/slots";
import { IdeaOutput, SCORE_KEYS, type Evaluation } from "@/lib/schemas";
import { SHARKS } from "../../../../config/sharks";

export const maxDuration = 300;

const Evaluations = z.array(
  z.object({
    shark_id: z.enum(SHARKS.map((s) => s.id) as [string, ...string[]]),
    idea_id: z.string(),
    scores: z.object(Object.fromEntries(SCORE_KEYS.map((k) => [k, z.coerce.number().int().min(1).max(5)]))),
    verdict: z.string().min(1, "Every verdict needs text"),
    question: z.string().min(1, "Every Shark needs a tough question"),
  }),
);

export async function POST(req: NextRequest) {
  return handle(async () => {
    const body = await req.json();
    const s = await loadSession(body.id, body.snapshot);

    switch (body.action) {
      case "fill": {
        if (!s.pending || s.pending.slot !== body.slot) throw new Error("That output is not waiting to be filled.");
        if (body.slot === "ideas") fillIdeas(s, z.array(IdeaOutput).parse(body.ideas), "operator");
        else if (body.slot === "regen") fillRegen(s, IdeaOutput.parse(body.idea), "operator");
        else {
          const rationale = String(body.rationale ?? "").trim();
          if (!rationale) throw new Error("Write the recommendation rationale.");
          fillPanel(s, Evaluations.parse(body.evaluations) as Evaluation[], rationale, "operator");
        }
        break;
      }
      case "set_source":
        if (!["operator", "ai"].includes(body.source)) throw new Error("source must be operator or ai");
        s.source = body.source;
        logEvent(s, "source_changed", { source: s.source });
        break;
      case "run_ai":
        if (!s.pending) throw new Error("Nothing is waiting to be filled.");
        logEvent(s, "operator_handed_to_ai", { slot: s.pending.slot });
        await runAI(s);
        break;
      default:
        throw new Error(`Unknown action: ${body.action}`);
    }
    await saveSession(s);
    return s;
  });
}
