import type { NextRequest } from "next/server";
import { readRunLog } from "@/lib/store";
import { handle } from "@/lib/api";

export async function GET(req: NextRequest) {
  return handle(async () => readRunLog(req.nextUrl.searchParams.get("sessionId") ?? undefined));
}
