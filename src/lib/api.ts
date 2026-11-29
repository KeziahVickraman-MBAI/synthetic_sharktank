// Small helper so every API route returns errors the same friendly way.
import { connection } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { LLMError } from "./llm";

export async function handle(fn: () => Promise<unknown>) {
  try {
    await connection(); // every route reads local files: always run per request, never at build time
    return Response.json(await fn());
  } catch (err) {
    unstable_rethrow(err); // let Next.js internal signals through
    const message = err instanceof Error ? err.message : String(err);
    console.error(err);
    const friendly = err instanceof LLMError ? message : `Something went wrong: ${message}`;
    return Response.json({ error: friendly }, { status: 500 });
  }
}
