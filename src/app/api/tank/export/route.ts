// Downloads for a session: GET /api/tank/export?id=<session>&kind=report|skill|session|calls|tree|bmc
// (report_md is the same file as report). 400 with a plain message for anything that cannot be built.
import type { NextRequest } from "next/server";
import { tankHandle, UserError } from "@/lib/tank/api";
import { EXPORT_KINDS, isExportKind } from "@/lib/tank/exports";
import { buildExport } from "@/lib/tank/exportsServer";
import { getTank } from "@/lib/tank/store";

export async function GET(req: NextRequest) {
  return tankHandle(async () => {
    const id = req.nextUrl.searchParams.get("id");
    const kind = req.nextUrl.searchParams.get("kind");
    if (!isExportKind(kind)) throw new UserError(`Unknown download "${kind ?? ""}". Use one of: ${EXPORT_KINDS.join(", ")}.`);
    if (!id) throw new UserError("Say which session to export: add ?id=<session id>.");
    const session = await getTank(id).catch(() => {
      throw new UserError("That session could not be found. Start a new one from the home page.");
    });
    const { body, filename, contentType } = await buildExport(session, kind);
    return new Response(body, { headers: { "Content-Type": contentType, "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" } });
  });
}
