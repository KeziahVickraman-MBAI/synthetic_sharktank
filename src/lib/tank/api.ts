// The wrapper every /api/tank route uses, so errors come back the same friendly way.
import "server-only";
import { connection } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { UserError } from "./errors";
import { TankLLMError } from "./llm";

export { UserError };

export async function tankHandle(fn: () => Promise<unknown>) {
  try {
    await connection(); // every route reads local files: always run per request, never at build time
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
