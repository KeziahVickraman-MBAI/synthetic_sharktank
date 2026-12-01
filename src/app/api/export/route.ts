// Export a stored session (used from the operator dashboard). Participants export
// from their own browser copy on the Recommendation screen, so that works without storage.
import type { NextRequest } from "next/server";
import { connection } from "next/server";
import { getSession, readRunLog } from "@/lib/store";
import { scoresCSV, sessionJSON } from "@/lib/exporter";

export async function GET(req: NextRequest) {
  await connection();
  try {
    const s = await getSession(req.nextUrl.searchParams.get("id") ?? "");
    if (req.nextUrl.searchParams.get("format") === "csv")
      return new Response(scoresCSV(s), {
        headers: { "Content-Type": "text/csv", "Content-Disposition": `attachment; filename="${s.id}_scores.csv"` },
      });
    return new Response(sessionJSON(s, await readRunLog(s.id)), {
      headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="${s.id}.json"` },
    });
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : String(err) }, { status: 404 });
  }
}
