// Ideas page, "Ask an AI yourself": POST { id, model, question } asks one model (Claude, GPT, GLM or
// Kimi) the plain question, places its answers on the shelf chart, and returns the updated session.
import type { NextRequest } from "next/server";
import { tankHandle, UserError } from "@/lib/tank/api";
import { runAsk } from "@/lib/tank/askServer";

export const maxDuration = 300; // one answer, one description, one embedding

export async function POST(req: NextRequest) {
  return tankHandle(async () => {
    const body = (await req.json().catch(() => ({}))) as { id?: unknown; model?: unknown; question?: unknown };
    if (typeof body.id !== "string") throw new UserError("Missing session id");
    return runAsk(body.id, body.model, body.question);
  }, req);
}
