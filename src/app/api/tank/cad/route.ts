// Stage 5: an idea's 3D model (BUILD.md section 5.3). Every action returns the updated session.
//   { id, action: "generate", ideaId, force? }   write and build the idea's shape program
//   { id, action: "refine", ideaId, note? }      improve it from the printability report
//   { id, action: "set_values", ideaId, values } save slider values and rebuild
//   { id, action: "review", ideaId, force? }     score the built model on usability, practicality and aesthetics
import type { NextRequest } from "next/server";
import { tankHandle, UserError } from "@/lib/tank/api";
import { generateCad, refineCad, reviewDesign, setCadValues } from "@/lib/tank/cad";

export async function POST(req: NextRequest) {
  return tankHandle(async () => {
    const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    if (typeof body.id !== "string") throw new UserError("Missing session id");
    if (typeof body.ideaId !== "string") throw new UserError("Say which idea the 3D model is for.");
    switch (body.action) {
      case "generate":
        return generateCad(body.id, body.ideaId, body.force === true);
      case "refine":
        return refineCad(body.id, body.ideaId, body.note);
      case "set_values":
        return setCadValues(body.id, body.ideaId, body.values);
      case "review":
        return reviewDesign(body.id, body.ideaId, body.force === true);
      default:
        throw new UserError(`Unknown action: ${String(body.action)}`);
    }
  }, req);
}
