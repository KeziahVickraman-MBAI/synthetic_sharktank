import { allActiveVersions } from "@/lib/prompts";
import { MOCK, MODEL } from "@/lib/llm";
import { handle } from "@/lib/api";

export async function GET() {
  return handle(async () => ({ model: MODEL, mock: MOCK, versions: allActiveVersions() }));
}
