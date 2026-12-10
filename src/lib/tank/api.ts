// The wrapper every /api/tank route uses, so errors come back the same friendly way.
import "server-only";
import { connection } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { UserError } from "./errors";
import { TankLLMError } from "./llm";
import { restoreTank } from "./store";

export { UserError };

/**
 * The browser sends its newest copy of the session with every change ("_session" in the body).
 * A server instance that has no copy, or an older one, adopts it before doing the work. This is
 * what lets the journey run on a host where instances do not share a disk.
 */
async function adoptCopy(req: Request) {
  if (req.method === "GET") return;
  const body = (await req.clone().json().catch(() => null)) as { _session?: unknown } | null;
  if (body && body._session) await restoreTank(body._session).catch(() => {});
}

export async function tankHandle(fn: () => Promise<unknown>, req?: Request) {
  try {
    await connection(); // every route reads local files: always run per request, never at build time
    if (req) await adoptCopy(req);
    const out = await fn();
    return out instanceof Response ? out : Response.json(out);
  } catch (err) {
    unstable_rethrow(err); // let Next.js internal signals through
    const message = err instanceof Error ? err.message : String(err);
    if (err instanceof UserError) return Response.json({ error: message }, { status: 400 });
    if (err instanceof TankLLMError) return Response.json({ error: message }, { status: 502 });
    console.error(err);
    return Response.json({ error: `Something went wrong: ${message}` }, { status: 500 });
  }
}
