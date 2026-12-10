// Stage 5 (Sharks): POST { id, action: "run", control?, force?, judge?: "sample" | "claude" | "gpt" | "open" } -> the updated TankSession.
// Four Sharks judge the shortlist (plus the most typical baseline idea as a control, unless
// control is false). With a panel already stored, the session comes back unchanged unless force is true.
import type { NextRequest } from "next/server";
import { tankHandle, UserError } from "@/lib/tank/api";
import { isPanelJudge, runPanel } from "@/lib/tank/panelServer";

export const maxDuration = 60; // the panel itself stops at 45 seconds (PANEL_BUDGET in panelServer.ts)

export async function POST(req: NextRequest) {
  return tankHandle(async () => {
    const body = (await req.json().catch(() => ({}))) as { id?: unknown; action?: unknown; control?: unknown; force?: unknown; judge?: unknown };
    if (typeof body.id !== "string") throw new UserError("Missing session id");
    if (body.action !== "run") throw new UserError(`Unknown action: ${String(body.action)}`);
    if (body.judge !== undefined && !isPanelJudge(body.judge)) throw new UserError("judge must be sample, claude, gpt or open");
    return runPanel(body.id, { control: body.control !== false, force: body.force === true, judge: body.judge });
  }, req);
}
