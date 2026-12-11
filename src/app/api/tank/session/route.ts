// Deep Tank sessions: create (POST), read or list (GET), and the quick actions (PATCH).
import type { NextRequest } from "next/server";
import { EXAMPLE_ANSWERS, EXAMPLE_PROFILE } from "../../../../../config/tank/questions";
import { branchExploration } from "@/lib/tank/exploration";
import { applyAction } from "@/lib/tank/actions";
import { tankHandle, UserError } from "@/lib/tank/api";
import { fixtureSession } from "@/lib/tank/demo/fixture";
import { liveProviders } from "@/lib/tank/llm";
import { blankTank, getTank, listTanks, logTankEvent, mutateTank, newId, restoreTank, saveTank } from "@/lib/tank/store";

export async function GET(req: NextRequest) {
  return tankHandle(async () => {
    const id = req.nextUrl.searchParams.get("id");
    if (id) return getTank(id);
    // The list is for the team's own review: just the facts needed to pick a session.
    return (await listTanks()).map((s) => ({ id: s.id, created_at: s.created_at, mode: s.mode, example: s.example, ideas: s.ideas.length, challenge: s.brief?.challenge ?? null, winner: s.winner?.idea_id ?? null }));
  });
}

export async function POST(req: NextRequest) {
  return tankHandle(async () => {
    const body = (await req.json().catch(() => ({}))) as { mode?: string; example?: boolean; fixture?: boolean; action?: string; id?: string };
    if (body.action === "branch") {
      if (typeof body.id !== "string") throw new UserError("Missing session id");
      const source = await getTank(body.id);
      if (!source.brief) throw new UserError("Confirm your brief first.");
      const branch = branchExploration(source, blankTank(source.mode));
      logTankEvent(branch, "exploration_branched", { source_id: source.id });
      await saveTank(branch);
      return branch;
    }
    if (body.fixture) {
      const s = fixtureSession(newId("tank"));
      await saveTank(s);
      return s;
    }
    if (body.mode && body.mode !== "live" && body.mode !== "demo") throw new UserError("mode must be live or demo");
    const live = await liveProviders();
    // A live run needs at least one connected model; otherwise the session runs on scripted sample output.
    const s = blankTank(body.mode !== "demo" && live.length > 0 ? "live" : "demo");
    if (body.example) {
      s.answers = { ...EXAMPLE_ANSWERS };
      s.profile = { ...EXAMPLE_PROFILE };
      s.example = true;
    }
    logTankEvent(s, "session_created", { mode: s.mode, requested: body.mode ?? null, example: s.example, live_providers: live });
    await saveTank(s);
    return s;
  }, req);
}

/** The browser hands back its copy of a session the server has lost (no shared storage, or a cleared data folder). */
export async function PUT(req: NextRequest) {
  return tankHandle(async () => {
    const body = (await req.json().catch(() => ({}))) as { session?: unknown };
    return restoreTank(body.session);
  });
}

export async function PATCH(req: NextRequest) {
  return tankHandle(async () => {
    const body = (await req.json()) as Record<string, unknown>;
    if (typeof body.id !== "string") throw new UserError("Missing session id");
    return mutateTank(body.id, (s) => applyAction(s, body));
  }, req);
}
