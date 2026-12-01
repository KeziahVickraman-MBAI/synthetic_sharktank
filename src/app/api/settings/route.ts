// App settings: the default output source for NEW sessions (Operator | AI),
// plus read-only status for the operator screen.
import type { NextRequest } from "next/server";
import { BACKEND, EPHEMERAL_STORAGE, getSettings, saveSettings } from "@/lib/store";
import { handle } from "@/lib/api";
import { MOCK, MODEL } from "@/lib/llm";

export async function GET() {
  return handle(async () => ({ ...(await getSettings()), backend: BACKEND, ephemeral: EPHEMERAL_STORAGE, mock: MOCK, model: MODEL }));
}

export async function POST(req: NextRequest) {
  return handle(async () => {
    const { default_source } = await req.json();
    if (!["operator", "ai"].includes(default_source)) throw new Error("default_source must be operator or ai");
    await saveSettings({ default_source });
    return { default_source };
  });
}
