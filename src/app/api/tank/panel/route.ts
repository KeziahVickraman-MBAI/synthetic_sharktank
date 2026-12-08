// Stage 6 (Sharks): POST { id, action: "run", control?, force? } -> the updated TankSession.
// Four Sharks judge the shortlist (plus the most typical baseline idea as a control, unless
// control is false). With a panel already stored, the session comes back unchanged unless force is true.
import type { NextRequest } from "next/server";
import { tankHandle, UserError } from "@/lib/tank/api";
import { runPanel } from "@/lib/tank/panelServer";

export const maxDuration = 300; // four Shark calls and one recommendation

export async function POST(req: NextRequest) {
  return tankHandle(async () => {
    const body = (await req.json().catch(() => ({}))) as { id?: unknown; action?: unknown; control?: unknown; force?: unknown };
    if (typeof body.id !== "string") throw new UserError("Missing session id");
    if (body.action !== "run") throw new UserError(`Unknown action: ${String(body.action)}`);
    return runPanel(body.id, { control: body.control !== false, force: body.force === true });
  }, req);
}
