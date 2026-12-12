// Downloads for a session (report_md is the same file as report). 400 with a plain message for
// anything that cannot be built.
//   GET  /api/tank/export?id=<session>&kind=report|skill|session|calls|tree|bmc
//   POST /api/tank/export {id, kind, _session}
// The app uses POST: it carries the browser's copy of the session, so a download still works on a
// host whose instances do not share storage (Vercel without Redis). GET stays for plain links.
import type { NextRequest } from "next/server";
import { tankHandle, UserError } from "@/lib/tank/api";
import { EXPORT_KINDS, isExportKind } from "@/lib/tank/exports";
import { buildExport } from "@/lib/tank/exportsServer";
import { getTank } from "@/lib/tank/store";

async function exportFile(id: unknown, kind: unknown): Promise<Response> {
  if (typeof kind !== "string" || !isExportKind(kind)) throw new UserError(`Unknown download "${typeof kind === "string" ? kind : ""}". Use one of: ${EXPORT_KINDS.join(", ")}.`);
  if (typeof id !== "string" || !id) throw new UserError("Say which session to export: add ?id=<session id>.");
  const session = await getTank(id).catch(() => {
    throw new UserError("That session could not be found. Start a new one from the home page.");
  });
  const { body, filename, contentType } = await buildExport(session, kind);
  return new Response(body, { headers: { "Content-Type": contentType, "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" } });
}

export async function GET(req: NextRequest) {
  return tankHandle(async () => exportFile(req.nextUrl.searchParams.get("id"), req.nextUrl.searchParams.get("kind")));
}

export async function POST(req: NextRequest) {
  return tankHandle(async () => {
    const body = (await req.json().catch(() => ({}))) as { id?: unknown; kind?: unknown };
    return exportFile(body.id, body.kind);
  }, req);
}
