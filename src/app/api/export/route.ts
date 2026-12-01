// Export a session. format=json: everything (answers, gates, ideas, scores,
// final choice, override reason, full event log). format=csv: one row per score.
import type { NextRequest } from "next/server";
import { connection } from "next/server";
import { getSession, readRunLog } from "@/lib/store";
import { results } from "@/lib/flow";
import { SHARKS } from "../../../../config/sharks";
import { RUBRIC } from "../../../../config/rubric";

const csvCell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export async function GET(req: NextRequest) {
  await connection();
  const id = req.nextUrl.searchParams.get("id") ?? "";
  const format = req.nextUrl.searchParams.get("format") ?? "json";
  try {
    const s = await getSession(id);
    const ranked = results(s).map((r, i) => ({ rank: i + 1, idea: r.idea.name, ...r.groups, total: r.total }));

    if (format === "csv") {
      const head = ["session_id", "condition", "kind", "source", "idea", "idea_origin", "shark", "criterion", "group", "score", "recommended", "chosen"];
      const rows = (s.panel?.evaluations ?? []).flatMap((e) => {
        const idea = s.ideas.find((i) => i.id === e.idea_id);
        return RUBRIC.map((c) => [
          s.id, s.condition, s.kind, s.source, idea?.name, idea?.origin,
          SHARKS.find((x) => x.id === e.shark_id)?.name, c.id, c.group, e.scores[c.id],
          s.panel!.recommendation.idea_id === e.idea_id, s.gate3?.chosen_id === e.idea_id,
        ]);
      });
      const csv = [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
      return new Response(csv, {
        headers: { "Content-Type": "text/csv", "Content-Disposition": `attachment; filename="${s.id}_scores.csv"` },
      });
    }

    const body = { exported_at: new Date().toISOString(), session: s, ranking: ranked, ai_calls: await readRunLog(s.id) };
    return new Response(JSON.stringify(body, null, 2), {
      headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="${s.id}.json"` },
    });
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : String(err) }, { status: 404 });
  }
}
