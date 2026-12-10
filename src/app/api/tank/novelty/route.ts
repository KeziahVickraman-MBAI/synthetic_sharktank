// Stage 4: POST { id } embeds any new ideas and recomputes session.novelty. Returns the updated session
// (never the vectors).
import type { NextRequest } from "next/server";
import { tankHandle, UserError } from "@/lib/tank/api";
import { measureNovelty } from "@/lib/tank/noveltyServer";

export async function POST(req: NextRequest) {
  return tankHandle(async () => {
    const body = (await req.json().catch(() => ({}))) as { id?: unknown };
    if (typeof body.id !== "string") throw new UserError("Missing session id");
    return measureNovelty(body.id);
  }, req);
}
