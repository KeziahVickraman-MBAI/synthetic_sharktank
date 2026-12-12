// Browser side. Keeps a copy of each session the browser has seen and uses it to put a session
// back on the server when the server has lost it.
//
// Why: on a host without shared storage (for example Vercel with no Redis attached) each server
// instance has its own temporary disk, so a session saved by one request may be missing on the
// next ("Session … was not found"). The same happens locally if the data folder is cleared. The
// browser's copy is the one thing that is always there, so a "not found" answer triggers one
// restore and one retry.
import { api } from "@/lib/client";
import { rememberRecipes } from "@/components/tank/three/meshes";
import type { TankSession } from "./types";

const memory = new Map<string, TankSession>();
const storageKey = (id: string) => `tank-session:${id}`;

/** Keep the newest copy of a session in this browser. */
export function rememberTank(s: TankSession) {
  const known = memory.get(s.id);
  if (known && known.updated_at > s.updated_at) return;
  memory.set(s.id, s);
  rememberRecipes(s); // so a 3D model the server has lost can be built again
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

// True once we know the server cannot be trusted to remember (it said so, or it lost a session).
// Changes then go one at a time, each carrying the newest copy, so no instance works from old data.
let carry = false;
export function serverForgets(yes: boolean) {
  if (yes) carry = true;
}
const queues = new Map<string, Promise<unknown>>();

/**
 * `api()` for session requests.
 * - Every change carries this browser's newest copy of the session, which the server adopts when
 *   it has none or an older one.
 * - If the server still answers "not found" and the browser holds a copy, the copy is handed back
 *   once and the request repeated.
 */
export async function tankApi<T = unknown>(url: string, method = "GET", body?: unknown): Promise<T> {
  const id = idOf(url, body);
  const send = async (): Promise<T> => {
    const copy = id ? recall(id) : null;
    const withCopy = () => (method !== "GET" && copy && body && typeof body === "object" ? { ...(body as object), _session: (id && recall(id)) || copy } : body);
    try {
      const out = await api<T>(url, method, withCopy());
      if (out && typeof out === "object" && (out as { kind?: string }).kind === "tank") rememberTank(out as unknown as TankSession);
      return out;
    } catch (e) {
      if (!copy || !/was not found/.test((e as Error).message)) throw e;
      carry = true;
      const restored = await api<TankSession>("/api/tank/session", "PUT", { session: copy });
      if (method === "GET" && url.startsWith("/api/tank/session")) return restored as unknown as T;
      return api<T>(url, method, withCopy());
    }
  };
  if (!carry || !id || method === "GET") return send();
  const next = (queues.get(id) ?? Promise.resolve()).catch(() => {}).then(send);
  queues.set(id, next);
  return next as Promise<T>;
}

/** A file built from a session on the server (a plan diagram, an export), and the name the server gave it. */
export interface TankFile {
  blob: Blob;
  filename: string | null;
}

/**
 * POST for a file rather than JSON (/api/tank/plan, /api/tank/export). Always carries this
 * browser's newest copy of the session, so the file can be built by any server instance, including
 * one that has never seen the session. `fallback` is the session to send when this browser has
 * not stored one yet (the screen's own copy).
 */
export async function tankFile(url: string, body: { id: string } & Record<string, unknown>, fallback?: TankSession | null): Promise<TankFile> {
  const copy = recall(body.id) ?? fallback ?? null;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(copy ? { ...body, _session: copy } : body),
    cache: "no-store",
  });
  if (!res.ok) {
    const j = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(j?.error || `The file could not be made (${res.status}).`);
  }
  const disposition = res.headers.get("content-disposition") ?? "";
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? null;
  return { blob: await res.blob(), filename };
}

/** Save a blob as a download with the given name. */
export function saveFile(file: TankFile, fallbackName: string) {
  const url = URL.createObjectURL(file.blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.filename ?? fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
