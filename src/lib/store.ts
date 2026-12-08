// Storage. Two backends behind the same functions:
// - Local files in ./data (default; DATA_DIR overrides; /tmp on Vercel).
// - Upstash Redis, when KV_REST_API_URL + KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL
//   + UPSTASH_REDIS_REST_TOKEN) are set. Needed on Vercel for Wizard-of-Oz, because the
//   operator's and the participant's requests can hit different server instances.
import "server-only";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import type { Session, Source } from "./schemas";

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
export const BACKEND = REDIS_URL && REDIS_TOKEN ? "redis" : "files";

const DATA_DIR = process.env.DATA_DIR || (process.env.VERCEL ? "/tmp/shark-tank-data" : path.join(process.cwd(), "data"));
export const EPHEMERAL_STORAGE = BACKEND === "files" && !process.env.DATA_DIR && !!process.env.VERCEL;

// ---------- tiny key-value layer ----------

async function redis(cmd: (string | number)[]): Promise<unknown> {
  const res = await fetch(REDIS_URL!, {
    method: "POST",
    headers: { Authorization: `Bearer ${REDIS_TOKEN}` },
    body: JSON.stringify(cmd),
    cache: "no-store",
  });
  const j = (await res.json()) as { result?: unknown; error?: string };
  if (j.error) throw new Error(`Storage error: ${j.error}`);
  return j.result;
}

const fileFor = (key: string) => {
  if (!/^[\w:.-]+$/.test(key)) throw new Error("Invalid key");
  return path.join(DATA_DIR, ...key.split(":")) + ".json";
};

async function getJSON<T>(key: string): Promise<T | null> {
  if (BACKEND === "redis") {
    const v = (await redis(["GET", key])) as string | null;
    return v ? JSON.parse(v) : null;
  }
  const f = fileFor(key);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null;
}

async function setJSON(key: string, value: unknown) {
  if (BACKEND === "redis") return void (await redis(["SET", key, JSON.stringify(value)]));
  const f = fileFor(key);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(value, null, 2));
}

async function del(key: string) {
  if (BACKEND === "redis") return void (await redis(["DEL", key]));
  const f = fileFor(key);
  if (fs.existsSync(f)) fs.unlinkSync(f);
}

/** Ids stored under a prefix, e.g. "session" -> keys "session:<id>". */
async function listIds(prefix: string): Promise<string[]> {
  if (BACKEND === "redis") return ((await redis(["SMEMBERS", `${prefix}:index`])) as string[]) ?? [];
  const dir = path.join(DATA_DIR, prefix);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -5));
}

async function addId(prefix: string, id: string) {
  if (BACKEND === "redis") await redis(["SADD", `${prefix}:index`, id]);
}
async function removeId(prefix: string, id: string) {
  if (BACKEND === "redis") await redis(["SREM", `${prefix}:index`, id]);
}

// ---------- ids ----------

export const newId = (prefix: string) =>
  `${prefix}_${new Date().toISOString().slice(0, 10).replace(/-/g, "")}_${crypto.randomBytes(3).toString("hex")}`;

const checkId = (id: string) => {
  if (!/^[\w-]+$/.test(id)) throw new Error("Invalid id");
  return id;
};

// ---------- sessions ----------

export async function getSession(id: string): Promise<Session> {
  const s = await getJSON<Session>(`session:${checkId(id)}`);
  if (!s) throw new Error(`Session ${id} not found`);
  if (s.version !== 3) throw new Error(`Session ${id} was made with an older version of the app.`);
  return s;
}

/**
 * Load a session for an update. The browser sends its own copy (`snapshot`) with every
 * request, because on Vercel without Redis the server's copy may live on another
 * instance or be gone. Whichever copy is newer wins.
 */
export async function loadSession(id: string, snapshot?: unknown): Promise<Session> {
  const stored = await getSession(id).catch(() => null);
  const snap = snapshot as Session | undefined;
  const validSnap = snap && snap.version === 3 && snap.id === id ? snap : null;
  if (stored && (!validSnap || (stored.updated_at ?? "") >= (validSnap.updated_at ?? ""))) return stored;
  if (validSnap) return structuredClone(validSnap);
  throw new Error(`Session ${id} not found`);
}

export async function saveSession(s: Session) {
  s.updated_at = new Date().toISOString();
  await setJSON(`session:${checkId(s.id)}`, s);
  await addId("session", s.id);
}

export async function listSessions(): Promise<Session[]> {
  const ids = await listIds("session");
  const all = await Promise.all(ids.map((id) => getJSON<Session>(`session:${id}`).catch(() => null)));
  return all
    .filter((s): s is Session => !!s && s.version === 3)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

// ---------- settings ----------

export interface Settings {
  default_source: Source;
}
export async function getSettings(): Promise<Settings> {
  return (await getJSON<Settings>("settings:app")) ?? { default_source: EPHEMERAL_STORAGE ? "ai" : "operator" };
}
export async function saveSettings(s: Settings) {
  await setJSON("settings:app", s);
}

// ---------- process history ----------

export interface HistoryEntry {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  type: "sketch" | "whiteboard" | "prompt" | "note";
  text: string;
  images: string[]; // compressed data URLs
  created_at: string;
}
export async function listHistory(): Promise<HistoryEntry[]> {
  const ids = await listIds("history");
  const all = await Promise.all(ids.map((id) => getJSON<HistoryEntry>(`history:${id}`)));
  return all.filter((e): e is HistoryEntry => !!e).sort((a, b) => a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at));
}
export async function saveHistory(e: HistoryEntry) {
  await setJSON(`history:${checkId(e.id)}`, e);
  await addId("history", e.id);
}
export async function deleteHistory(id: string) {
  await del(`history:${checkId(id)}`);
  await removeId("history", id);
}

// ---------- small time-limited cache (live skill sweep) ----------

export async function getCached<T>(key: string, maxAgeMs: number): Promise<T | null> {
  const hit = await getJSON<{ at: number; data: T }>(`cache:${key}`).catch(() => null);
  return hit && Date.now() - hit.at < maxAgeMs ? hit.data : null;
}
export async function setCached(key: string, data: unknown) {
  await setJSON(`cache:${key}`, { at: Date.now(), data }).catch(() => {});
}

// ---------- AI run log ----------

const RUNLOG_FILE = path.join(DATA_DIR, "runlog.jsonl");

export async function appendRunLog(entry: object) {
  if (BACKEND === "redis") return void (await redis(["RPUSH", "runlog", JSON.stringify(entry)]));
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.appendFileSync(RUNLOG_FILE, JSON.stringify(entry) + "\n");
}

export async function readRunLog(sessionId?: string): Promise<Record<string, unknown>[]> {
  let lines: string[];
  if (BACKEND === "redis") lines = ((await redis(["LRANGE", "runlog", 0, -1])) as string[]) ?? [];
  else lines = fs.existsSync(RUNLOG_FILE) ? fs.readFileSync(RUNLOG_FILE, "utf8").split("\n").filter(Boolean) : [];
  return lines
    .map((l) => JSON.parse(l))
    .filter((e) => !sessionId || e.session_id === sessionId)
    .reverse();
}

// ---------- generic access for other modules ----------

/** The Deep Tank journey (src/lib/tank) keeps its own records here, e.g. "tank:<id>" -> data/tank/<id>.json. */
export const kv = { get: getJSON, set: setJSON, del, list: listIds, add: addId, remove: removeId };
export { DATA_DIR };
