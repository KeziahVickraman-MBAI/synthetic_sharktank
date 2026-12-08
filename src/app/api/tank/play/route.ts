// Stage 2 (Play): POST { id, action: "deal" | "wildcard" } -> the updated TankSession.
import type { NextRequest } from "next/server";
import { tankHandle, UserError } from "@/lib/tank/api";
import { dealCards, dealWildcard } from "@/lib/tank/play";

export async function POST(req: NextRequest) {
  return tankHandle(async () => {
    const body = (await req.json().catch(() => ({}))) as { id?: unknown; action?: unknown };
    if (typeof body.id !== "string") throw new UserError("Missing session id");
    if (body.action === "deal") return dealCards(body.id);
    if (body.action === "wildcard") return dealWildcard(body.id);
    throw new UserError(`Unknown action: ${String(body.action)}`);
  }, req);
}
