// One Plan-stage diagram as an interactive Archify page (shown in a frame, or downloaded).
//   GET  /api/tank/plan?id=<session>&view=launch|weeks|map|log[&download=1]
//   POST /api/tank/plan {id, view, download?, _session}
// The page uses POST: it carries the browser's copy of the session, so the diagram still draws on
// a host whose instances do not share storage (Vercel without Redis), where a GET can land on an
// instance that has never seen the session. GET stays for plain links and old bookmarks.
import type { NextRequest } from "next/server";
import { tankHandle, UserError } from "@/lib/tank/api";
import { ArchifyError, renderArchify } from "@/lib/tank/archify";
import { isPlanView, planDiagram, planWinner } from "@/lib/tank/plan";
import { getTank } from "@/lib/tank/store";

const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "plan";

async function planPage(id: unknown, view: unknown, download: boolean): Promise<Response> {
  if (typeof id !== "string" || !id) throw new UserError("Missing session id");
  if (typeof view !== "string" || !isPlanView(view)) throw new UserError("view must be launch, weeks, map or log");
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
  // Always named, so a POST caller can save it under the same name a GET download gets.
  const name = `${slug(planWinner(s)?.name ?? "plan")}-${view}.html`;
  headers["content-disposition"] = `${download ? "attachment" : "inline"}; filename="${name}"`;
  return new Response(html, { headers });
}

export async function GET(req: NextRequest) {
  return tankHandle(async () => {
    const q = req.nextUrl.searchParams;
    return planPage(q.get("id"), q.get("view"), !!q.get("download"));
  });
}

export async function POST(req: NextRequest) {
  return tankHandle(async () => {
    const body = (await req.json().catch(() => ({}))) as { id?: unknown; view?: unknown; download?: unknown };
    return planPage(body.id, body.view, !!body.download);
  }, req);
}
