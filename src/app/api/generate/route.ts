// The participant asks for an output slot (ideas, a regenerated card, the panel).
// Source = AI: filled now. Source = operator: marked pending; the screen shows
// "Generating…" and polls until the operator submits.
import { checkpoint } from "@/lib/undo";
import type { NextRequest } from "next/server";
import { loadSession, saveSession } from "@/lib/store";
import { handle } from "@/lib/api";
import { requestSlot } from "@/lib/slots";
import type { Slot } from "@/lib/schemas";

export const maxDuration = 300; // AI panel = 4 model calls

export async function POST(req: NextRequest) {
  return handle(async () => {
    const { id, slot, ideaId, snapshot } = (await req.json()) as { id: string; slot: Slot; ideaId?: string; snapshot?: unknown };
    const s = await loadSession(id, snapshot);
    if (s.pending) return s; // already waiting (e.g. a double click or a page reload)

    if (slot === "ideas") {
      if (!s.problem.confirmed) throw new Error("Confirm the problem statement at Gate 1 first.");
      if (s.ideas.length > 0) return s;
    } else if (slot === "regen") {
      const i = s.ideas.find((x) => x.id === ideaId);
      if (!i || i.status === "replaced") throw new Error("Idea not found");
      if (s.gate2_confirmed) throw new Error("Gate 2 is already closed.");
    } else if (slot === "panel") {
      if (!s.gate2_confirmed) throw new Error("Select the ideas for the panel at Gate 2 first.");
      if (s.panel) return s;
    } else throw new Error("Unknown slot");

    if (slot === "regen") checkpoint(s, "replace pitch");
    await requestSlot(s, slot, ideaId);
    await saveSession(s);
    return s;
  });
}
