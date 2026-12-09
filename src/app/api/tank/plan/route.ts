// GET /api/tank/plan?id=<session>&view=launch|weeks|map|log[&download=1]
// One Plan-stage diagram as an interactive Archify page (shown in a frame, or downloaded).
import type { NextRequest } from "next/server";
import { tankHandle, UserError } from "@/lib/tank/api";
import { ArchifyError, renderArchify } from "@/lib/tank/archify";
import { isPlanView, planDiagram, planWinner } from "@/lib/tank/plan";
import { getTank } from "@/lib/tank/store";

const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "plan";

export async function GET(req: NextRequest) {
  return tankHandle(async () => {
    const id = req.nextUrl.searchParams.get("id");
    const view = req.nextUrl.searchParams.get("view");
    if (!id) throw new UserError("Missing session id");
    if (!isPlanView(view)) throw new UserError("view must be launch, weeks, map or log");
    const s = await getTank(id);
    let html: string;
    try {
      html = await renderArchify(planDiagram(s, view));
    } catch (e) {
      if (e instanceof ArchifyError) throw new UserError(e.message);
      throw e;
    }
    const headers: Record<string, string> = {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      // The page is Archify's own: scripts inline, nothing loaded from elsewhere.
      "content-security-policy": "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src blob:; frame-ancestors 'self'",
    };
    if (req.nextUrl.searchParams.get("download")) {
      const name = `${slug(planWinner(s)?.name ?? "plan")}-${view}.html`;
      headers["content-disposition"] = `attachment; filename="${name}"`;
    }
    return new Response(html, { headers });
  });
}
