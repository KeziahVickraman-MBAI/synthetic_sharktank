import type { NextRequest } from "next/server";
import { tankHandle, UserError } from "@/lib/tank/api";
import { estimatePracticality } from "@/lib/tank/practicalityServer";
export const maxDuration = 40;
export async function POST(req: NextRequest) {
  return tankHandle(async () => {
    const body = await req.json();
    if (typeof body.id !== "string") throw new UserError("Missing session id");
    return estimatePracticality(body.id);
  }, req);
}
