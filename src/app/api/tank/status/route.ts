// What is connected: the three model lanes and the Python backend. Never returns a key.
import { EPHEMERAL_STORAGE } from "@/lib/store";
import { tankHandle } from "@/lib/tank/api";
import { providerStatuses } from "@/lib/tank/llm";
import { backendHealth } from "@/lib/tank/backend";
import type { TankStatus } from "@/lib/tank/types";

export async function GET() {
  return tankHandle(async (): Promise<TankStatus> => {
    const [providers, backend] = await Promise.all([providerStatuses(), backendHealth()]);
    return { providers, live_count: providers.filter((p) => p.live).length, forced_demo: process.env.MOCK_AI === "true", backend, shared_storage: !EPHEMERAL_STORAGE };
  });
}
