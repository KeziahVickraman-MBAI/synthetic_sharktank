// Browser side. Keeps a copy of each session the browser has seen and uses it to put a session
// back on the server when the server has lost it.
//
// Why: on a host without shared storage (for example Vercel with no Redis attached) each server
// instance has its own temporary disk, so a session saved by one request may be missing on the
// next ("Session … was not found"). The same happens locally if the data folder is cleared. The
// browser's copy is the one thing that is always there, so a "not found" answer triggers one
// restore and one retry.
import { api } from "@/lib/client";
import type { TankSession } from "./types";

const memory = new Map<string, TankSession>();
const storageKey = (id: string) => `tank-session:${id}`;

/** Keep the newest copy of a session in this browser. */
export function rememberTank(s: TankSession) {
  const known = memory.get(s.id);
  if (known && known.updated_at > s.updated_at) return;
  memory.set(s.id, s);
  try {
    window.localStorage.setItem(storageKey(s.id), JSON.stringify(s));
  } catch {
    // Storage full or unavailable: the in-memory copy still covers this tab.
  }
}

function recall(id: string): TankSession | null {
  const known = memory.get(id);
  if (known) return known;
  try {
    const raw = window.localStorage.getItem(storageKey(id));
    return raw ? (JSON.parse(raw) as TankSession) : null;
  } catch {
    return null;
  }
}

const idOf = (url: string, body: unknown): string | null => {
  const fromBody = body && typeof body === "object" ? (body as { id?: unknown }).id : null;
  if (typeof fromBody === "string") return fromBody;
  return new URL(url, "http://x").searchParams.get("id");
};

/**
 * `api()` for session requests. If the server answers that the session was not found and this
 * browser holds a copy, the copy is sent back once and the request is repeated.
 */
export async function tankApi<T = unknown>(url: string, method = "GET", body?: unknown): Promise<T> {
  try {
    return await api<T>(url, method, body);
  } catch (e) {
    const id = idOf(url, body);
    const copy = id ? recall(id) : null;
    if (!copy || !/was not found/.test((e as Error).message)) throw e;
    await api("/api/tank/session", "PUT", { session: copy });
    return api<T>(url, method, body);
  }
}
