// Live GitHub sweep. Returns skill metadata only; the browser ranks it with the same
// deterministic rules as the cached index. On any failure, tells the browser to fall back.
import type { NextRequest } from "next/server";
import { handle } from "@/lib/api";
import { liveSweep } from "@/lib/skills/live";
import type { Need } from "@/lib/skills/types";

export const maxDuration = 30;

export async function POST(req: NextRequest) {
  return handle(async () => {
    const { needs } = (await req.json()) as { needs: Need[] };
    if (!Array.isArray(needs)) throw new Error("needs must be a list");
    try {
      return { ok: true, ...(await liveSweep(needs)) };
    } catch (err) {
      console.warn(`Live skill sweep unavailable: ${(err as Error).message}`); // message only, no request details
      return { ok: false, reason: (err as Error).message };
    }
  });
}
