// What is connected: the three model lanes and the Python backend. Never returns a key.
import { EPHEMERAL_STORAGE } from "@/lib/store";
import { tankHandle } from "@/lib/tank/api";
import { providerStatuses } from "@/lib/tank/llm";
import type { BackendHealth, TankStatus } from "@/lib/tank/types";

const BACKEND_URL = (process.env.TANK_BACKEND_URL || "http://127.0.0.1:8787").replace(/\/$/, "");

async function backendHealth(): Promise<BackendHealth | null> {
  try {
    const res = await fetch(`${BACKEND_URL}/health`, { signal: AbortSignal.timeout(1500), cache: "no-store" });
    if (!res.ok) return null;
    const j = (await res.json()) as Partial<BackendHealth>;
    return { ok: !!j.ok, embed_engine: j.embed_engine ?? null, cad_engine: j.cad_engine ?? null };
  } catch {
    return null;
  }
}

export async function GET() {
  return tankHandle(async (): Promise<TankStatus> => {
    const [providers, backend] = await Promise.all([providerStatuses(), backendHealth()]);
    return { providers, live_count: providers.filter((p) => p.live).length, forced_demo: process.env.MOCK_AI === "true", backend, shared_storage: !EPHEMERAL_STORAGE };
  });
}
