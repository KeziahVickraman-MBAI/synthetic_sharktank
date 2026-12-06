// Stateless CAD build: a shape program (and optional slider values) in, a CadBuild out.
// The Python backend does the geometry; built meshes are cached on disk by their hash,
// so a shape that was built once still loads when the backend is switched off.
import type { NextRequest } from "next/server";
import { tankHandle, UserError } from "@/lib/tank/api";
import { BackendOfflineError, buildCad, CadProgramError } from "@/lib/tank/backend";
import type { ShapeProgram } from "@/lib/tank/types";

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

export async function POST(req: NextRequest) {
  return tankHandle(async () => {
    const body: unknown = await req.json().catch(() => null);
    const program = isObject(body) ? body.program : null;
    const values = isObject(body) ? body.values : undefined;
    // A light check only: the backend checks the program properly and explains what is wrong.
    if (!isObject(program) || !Array.isArray(program.params) || !Array.isArray(program.parts))
      throw new UserError("Send { program, values? }, where program has a params list and a parts list.");
    if (values != null && !isObject(values)) throw new UserError("values must be an object of numbers, one per parameter key.");

    try {
      return await buildCad(program as unknown as ShapeProgram, (values ?? undefined) as Record<string, number> | undefined);
    } catch (err) {
      if (err instanceof CadProgramError) return Response.json({ error: err.message, errors: err.errors }, { status: 422 });
      if (err instanceof BackendOfflineError) return Response.json({ error: err.message }, { status: 503 });
      throw err;
    }
  });
}
