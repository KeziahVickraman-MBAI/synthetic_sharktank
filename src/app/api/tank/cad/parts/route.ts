// The model taken apart for the viewer: a shape program (and optional slider values) in, one
// mesh per part out, with the openings that are lights, screens or grilles filled. Stateless,
// like the build route, and cached on disk by the build's hash.
import type { NextRequest } from "next/server";
import { tankHandle, UserError } from "@/lib/tank/api";
import { BackendOfflineError, cadParts, CadProgramError } from "@/lib/tank/backend";
import { inlayIndexes } from "@/lib/tank/finish";
import type { ShapeProgram } from "@/lib/tank/types";

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

export async function POST(req: NextRequest) {
  return tankHandle(async () => {
    const body: unknown = await req.json().catch(() => null);
    const program = isObject(body) ? body.program : null;
    const values = isObject(body) ? body.values : undefined;
    if (!isObject(program) || !Array.isArray(program.params) || !Array.isArray(program.parts))
      throw new UserError("Send { program, values? }, where program has a params list and a parts list.");
    if (values != null && !isObject(values)) throw new UserError("values must be an object of numbers, one per parameter key.");
    const prog = program as unknown as ShapeProgram;
    try {
      return await cadParts(prog, (values ?? undefined) as Record<string, number> | undefined, inlayIndexes(prog));
    } catch (err) {
      if (err instanceof CadProgramError) return Response.json({ error: err.message, errors: err.errors }, { status: 422 });
      if (err instanceof BackendOfflineError) return Response.json({ error: err.message }, { status: 503 });
      throw err;
    }
  });
}
