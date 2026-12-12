// What is connected: the three model lanes, GPT (for the ask-an-AI comparison) and the Python backend. Never returns a key.
import { EPHEMERAL_STORAGE } from "@/lib/store";
import { tankHandle } from "@/lib/tank/api";
import { gptStatus, providerStatuses } from "@/lib/tank/llm";
import { backendHealth, backendNote } from "@/lib/tank/backend";
import { ASK_MODELS, type TankStatus } from "@/lib/tank/types";

export async function GET() {
  return tankHandle(async (): Promise<TankStatus> => {
    const [providers, gpt, backend] = await Promise.all([providerStatuses(), gptStatus(), backendHealth()]);
    const ask_models = ASK_MODELS.map((m) => (m === "gpt" ? gpt : { ...providers.find((p) => p.id === m)!, id: m }));
    return { providers, ask_models, live_count: providers.filter((p) => p.live).length, forced_demo: process.env.MOCK_AI === "true", backend, backend_note: backend ? null : backendNote(), shared_storage: !EPHEMERAL_STORAGE };
  });
}
