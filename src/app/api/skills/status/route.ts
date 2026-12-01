// Whether the live GitHub sweep can be offered (a token is configured). Never returns the token.
import { handle } from "@/lib/api";
import { LIVE_AVAILABLE } from "@/lib/skills/live";

export async function GET() {
  return handle(async () => ({ live: LIVE_AVAILABLE }));
}
