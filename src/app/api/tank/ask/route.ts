// Direct chat: Claude or GPT, measured against the same novelty baseline as the ideas.
import type { NextRequest } from "next/server";
import { tankHandle, UserError } from "@/lib/tank/api";
import { runAsk } from "@/lib/tank/askServer";

export const maxDuration = 300; // one answer, followed by novelty measurement

export async function POST(req: NextRequest) {
  return tankHandle(async () => {
    const body = (await req.json().catch(() => ({}))) as { id?: unknown; model?: unknown; question?: unknown };
    if (typeof body.id !== "string") throw new UserError("Missing session id");
    return runAsk(body.id, body.model, body.question);
  }, req);
}
