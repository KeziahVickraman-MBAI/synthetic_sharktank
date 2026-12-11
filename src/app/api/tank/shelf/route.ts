// Stage 4b: POST { id } describes any idea that needs it (six shelf fields), then measures every idea
// against the hand-checked product shelf. Returns the updated session.
import type { NextRequest } from "next/server";
import { tankHandle, UserError } from "@/lib/tank/api";
import { measureShelf } from "@/lib/tank/shelfServer";

export const maxDuration = 300; // a live run asks a model to describe the ideas once

export async function POST(req: NextRequest) {
  return tankHandle(async () => {
    const body = (await req.json().catch(() => ({}))) as { id?: unknown };
    if (typeof body.id !== "string") throw new UserError("Missing session id");
    return measureShelf(body.id);
  }, req);
}
