// Storage for Deep Tank sessions: data/tank/<id>.json (or Redis, via the same key-value layer
// as the rest of the app). One writer at a time per session, so a slow model call that
// finishes late can never overwrite a newer change.
import "server-only";
import { kv, newId } from "../store";
import { EMPTY_ANSWERS, TANK_VERSION, normalizeLegacySession, type TankSession } from "./types";

export { newId };

const key = (id: string) => {
  if (!/^[\w-]+$/.test(id)) throw new Error("Invalid session id");
  return `tank:${id}`;
};

export function logTankEvent(s: TankSession, type: string, detail?: unknown) {
  s.events.push({ at: new Date().toISOString(), type, detail });
}

export function blankTank(mode: TankSession["mode"]): TankSession {
  const now = new Date().toISOString();
  return {
    id: newId("tank"),
    kind: "tank",
    version: TANK_VERSION,
    created_at: now,
    updated_at: now,
    mode,
    example: false,
    answers: { ...EMPTY_ANSWERS },
    brief: null,
    play: { cards: [], personas: [], deals: 0, wildcards: 0 },
    runs: [],
    ideas: [],
    novelty: null,
    panel: null,
    winner: null,
    events: [],
    prompt_versions_used: {},
  };
}

export async function getTank(id: string): Promise<TankSession> {
  const s = await kv.get<TankSession>(key(id));
  if (!s) throw new Error(`Session ${id} was not found. Start a new one from the home page.`);
  if (s.version !== TANK_VERSION) throw new Error(`Session ${id} was made with an older version of the app.`);
  return normalizeLegacySession(s); // the old shared "open" lane becomes GLM or Kimi
}

export async function saveTank(s: TankSession) {
  s.updated_at = new Date().toISOString();
  await kv.set(key(s.id), s);
  await kv.add("tank", s.id);
}

/**
 * Put back a session the browser kept a copy of (see clientSession.ts). The copy is saved only
 * when the server has no copy, or an older one, so a stale browser tab cannot undo newer work.
 */
export async function restoreTank(copy: unknown): Promise<TankSession> {
  const s = copy as Partial<TankSession> | null;
  if (!s || s.kind !== "tank" || s.version !== TANK_VERSION || typeof s.id !== "string" || !/^tank_[0-9a-z_]{6,40}$/i.test(s.id) || typeof s.updated_at !== "string" || !Array.isArray(s.ideas) || !Array.isArray(s.events))
    throw new Error("That is not a session this version of the app can restore.");
  const existing = await kv.get<TankSession>(key(s.id));
  if (existing && existing.version === TANK_VERSION && existing.updated_at >= s.updated_at) return normalizeLegacySession(existing);
  const restored = normalizeLegacySession(s as TankSession);
  await kv.set(key(restored.id), restored);
  await kv.add("tank", restored.id);
  return restored;
}

export async function listTanks(): Promise<TankSession[]> {
  const ids = await kv.list("tank");
  const all = await Promise.all(ids.map((id) => kv.get<TankSession>(key(id)).catch(() => null)));
  return all.filter((s): s is TankSession => !!s && s.version === TANK_VERSION).map(normalizeLegacySession).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

// The queue lives on globalThis so every route handler in this process shares it,
// even when the dev server reloads a module.
const g = globalThis as typeof globalThis & { __tankQueues?: Map<string, Promise<unknown>> };
const queues = (g.__tankQueues ??= new Map());

/**
 * Load the newest copy of a session, change it, save it. Calls for the same session run one
 * after another. Do slow work (model calls, CAD builds) BEFORE calling this, then apply the result here.
 */
export async function mutateTank(id: string, change: (s: TankSession) => void | Promise<void>): Promise<TankSession> {
  const previous = queues.get(id) ?? Promise.resolve();
  const run = previous
    .catch(() => {})
    .then(async () => {
      const s = await getTank(id);
      await change(s);
      await saveTank(s);
      return s;
    });
  queues.set(id, run);
  try {
    return await run;
  } finally {
    if (queues.get(id) === run) queues.delete(id);
  }
}

// ---------- embedding vectors (kept beside the session, never sent to the browser) ----------

export interface VectorStore {
  engine: string;
  vectors: Record<string, { text_hash: string; v: number[] }>; // by idea id
}
export const getVectors = (id: string) => kv.get<VectorStore>(`tankvec:${id.replace(/[^\w-]/g, "")}`);
export const saveVectors = (id: string, v: VectorStore) => kv.set(`tankvec:${id.replace(/[^\w-]/g, "")}`, v);
