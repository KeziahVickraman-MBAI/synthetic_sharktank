import "server-only";
// Client for the Python backend (backend/, see documentation/BUILD.md section 5.5): sentence
// embeddings and parametric CAD builds. The Python service keeps no state, so this module adds
// the two things the app needs on top of it:
// - a `hash` for every build (sha256 of the program and the slider values), and
// - a disk cache of built meshes in <DATA_DIR>/cache/mesh/, so a shape that was built once
//   keeps working even when the backend is later switched off.
// Only Node built-ins (as named imports) and type imports are used, so the module can be loaded
// in a plain Node test through the harness at the top of tests/journey.cjs.
import { promises as fsp } from "fs";
import { join } from "path";
import { createHash, randomBytes } from "crypto";
import type { BackendHealth, CadBuild, CadParts, CadPiece, PrintReport, ShapeProgram } from "./types";

export const BACKEND_URL = process.env.TANK_BACKEND_URL || "http://127.0.0.1:8787";

const BASE = BACKEND_URL.replace(/\/+$/, "");
// The same rule as src/lib/store.ts: ./data by default, DATA_DIR overrides, /tmp on Vercel.
const DATA_DIR = process.env.DATA_DIR || (process.env.VERCEL ? "/tmp/shark-tank-data" : join(process.cwd(), "data"));
const MESH_DIR = join(DATA_DIR, "cache", "mesh");
// Hosted online (docs/deploy-engine.md), the engine is further away, may be waking up from sleep,
// and asks for the shared token in an x-tank-token header. The token never leaves the server.
const LOCAL = /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:|\/|$)/i.test(BASE);
const TOKEN = (process.env.TANK_BACKEND_TOKEN || "").trim();
const HEADERS: Record<string, string> = { "content-type": "application/json", ...(TOKEN ? { "x-tank-token": TOKEN } : {}) };
const HEALTH_TIMEOUT_MS = LOCAL ? 1_500 : 8_000;
const HEALTH_CACHE_MS = 5_000;
const EMBED_TIMEOUT_MS = 30_000; // the backend itself waits up to 20 s for a model that is still loading
const EMBED_BATCH = 64; // texts per request
const CAD_TIMEOUT_MS = 60_000;
const HASH = /^[0-9a-f]{8,64}$/;

const OFFLINE = LOCAL
  ? 'The 3D engine is not running. Start it with "npm run dev:all" (or "npm run backend" in a second terminal) and try again.'
  : "The online 3D engine did not answer. After a quiet spell it takes about a minute to wake up: try again shortly. If it keeps failing, check TANK_BACKEND_URL (docs/deploy-engine.md).";
const TOO_SLOW = "The 3D engine took more than a minute to build this shape and was stopped. Try a simpler shape.";
// A Hugging Face Space that its owner (or Hugging Face) has PAUSED answers every request with 503 and
// "The space is paused". Unlike a sleeping Space it never wakes by itself, so say what to do.
const SPACE_HOST = BASE.match(/^https:\/\/([a-z0-9-]+)\.hf\.space/i)?.[1] ?? null;
export const PAUSED = () =>
  `The online 3D engine is paused on Hugging Face, so it will not wake up by itself. Its owner must open the engine's Space on huggingface.co${SPACE_HOST ? ` (${SPACE_HOST})` : ""} and press "Restart this Space". Models built earlier still show.`;
const isPaused = (text: string) => /space is paused/i.test(text);

/** Why the last health check failed, in words for the user (null when the engine answered, or no reason is known). */
let healthNote: string | null = null;
export const backendNote = () => healthNote;

// ---------- errors ----------

/** The backend could not evaluate the program (HTTP 422). `errors` name the part and field, ready to hand back to a model. */
export class CadProgramError extends Error {
  errors: string[];
  constructor(message: string, errors: string[]) {
    super(message);
    this.name = "CadProgramError";
    this.errors = errors;
  }
}

/** The backend is unreachable, too slow, or failed (HTTP 5xx). The message can be shown to the user as it is. */
export class BackendOfflineError extends Error {
  constructor(message: string = OFFLINE) {
    super(message);
    this.name = "BackendOfflineError";
  }
}

// ---------- health ----------

let lastHealth: { at: number; answer: Promise<BackendHealth | null> } | null = null;

/** What the backend can do right now, or null when it is not running. The answer is reused for 5 seconds. */
export function backendHealth(): Promise<BackendHealth | null> {
  if (lastHealth && Date.now() - lastHealth.at < HEALTH_CACHE_MS) return lastHealth.answer;
  lastHealth = { at: Date.now(), answer: fetchHealth() };
  return lastHealth.answer;
}

async function fetchHealth(): Promise<BackendHealth | null> {
  try {
    const res = await fetch(`${BASE}/health`, { headers: HEADERS, signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS), cache: "no-store" });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      healthNote = isPaused(text) ? PAUSED() : LOCAL ? null : `The online 3D engine answered with error ${res.status}.`;
      return null;
    }
    healthNote = null;
    const j = (await res.json()) as Partial<BackendHealth> | null;
    if (!j || typeof j !== "object") return null;
    return {
      ok: j.ok === true,
      embed_engine: typeof j.embed_engine === "string" ? j.embed_engine : null,
      cad_engine: typeof j.cad_engine === "string" ? j.cad_engine : null,
    };
  } catch {
    healthNote = null; // unreachable or too slow: the general message applies
    return null;
  }
}

// ---------- embeddings ----------

/**
 * Unit-length embedding vectors, one per text and in the same order. Returns null when the
 * backend is unreachable or has no embedding model, so the caller can use its own fallback.
 */
export async function embedTexts(texts: string[]): Promise<{ engine: string; vectors: number[][] } | null> {
  let engine = "";
  const vectors: number[][] = [];
  // An empty list still makes one request, so the answer says whether a model is available.
  for (let start = 0; start === 0 || start < texts.length; start += EMBED_BATCH) {
    const batch = texts.slice(start, start + EMBED_BATCH);
    const answer = await embedBatch(batch);
    if (!answer || (engine && answer.engine !== engine)) return null;
    engine = answer.engine;
    for (const v of answer.vectors) vectors.push(v);
  }
  return { engine, vectors };
}

async function embedBatch(texts: string[]): Promise<{ engine: string; vectors: number[][] } | null> {
  try {
    const res = await fetch(`${BASE}/embed`, {
      method: "POST",
      headers: HEADERS,
      body: JSON.stringify({ texts }),
      signal: AbortSignal.timeout(EMBED_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) return null; // 503: the model could not be loaded
    const j = (await res.json()) as { engine?: unknown; vectors?: unknown } | null;
    if (!j || typeof j.engine !== "string" || !j.engine || !Array.isArray(j.vectors)) return null;
    if (j.vectors.length !== texts.length || !j.vectors.every((v) => Array.isArray(v))) return null;
    return { engine: j.engine, vectors: j.vectors as number[][] };
  } catch {
    return null;
  }
}

// ---------- CAD: hash, build, cache ----------

/** The slider values a build really uses: defaults filled in, clamped to min..max, unknown keys dropped (the backend does the same). */
function effectiveValues(program: ShapeProgram, values?: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of Array.isArray(program?.params) ? program.params : []) {
    if (!p || typeof p.key !== "string") continue;
    const given = values?.[p.key];
    let value = typeof given === "number" && Number.isFinite(given) ? given : p.value;
    if (typeof value !== "number" || !Number.isFinite(value)) continue; // not a valid program; the backend will say why
    if (Number.isFinite(p.min) && Number.isFinite(p.max) && p.min <= p.max) value = Math.min(Math.max(value, p.min), p.max);
    out[p.key] = value;
  }
  return out;
}

/** JSON with object keys in sorted order, so the same data always gives the same text. */
function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    const keys = Object.keys(o).filter((k) => o[k] !== undefined).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

/**
 * The cache key of a build: sha256 over canonical JSON of { program, values }, first 20 hex
 * characters. Missing values are filled from the parameter defaults, so "no values" and
 * "the default values" hash the same.
 */
export function cadHash(program: ShapeProgram, values?: Record<string, number>): string {
  const canonical = canonicalJson({ program, values: effectiveValues(program, values) });
  return createHash("sha256").update(canonical).digest("hex").slice(0, 20);
}

const building = new Map<string, Promise<CadBuild>>(); // builds in flight, so the same shape is never built twice at once

/**
 * Build a shape program into an STL, OpenSCAD source and a printability report. Served from
 * the disk cache when this exact program and values were built before; otherwise the backend
 * builds it and the result is cached. Throws CadProgramError (the program is invalid) or
 * BackendOfflineError (the backend cannot be reached and the shape is not in the cache).
 */
export async function buildCad(program: ShapeProgram, values?: Record<string, number>): Promise<CadBuild> {
  const hash = cadHash(program, values);
  const cached = await readCached(hash);
  if (cached) return cached;
  let run = building.get(hash);
  if (!run) {
    run = requestBuild(hash, program, effectiveValues(program, values)).finally(() => building.delete(hash));
    building.set(hash, run);
  }
  return run;
}

async function readCached(hash: string): Promise<CadBuild | null> {
  const [mesh, meta] = await Promise.all([readMesh(hash), readBuildMeta(hash)]);
  if (!mesh || !meta) return null;
  return { hash, stl_b64: Buffer.from(mesh.buffer, mesh.byteOffset, mesh.byteLength).toString("base64"), scad: meta.scad, report: meta.report };
}

async function requestBuild(hash: string, program: ShapeProgram, values: Record<string, number>): Promise<CadBuild> {
  let status: number;
  let body: { stl_b64?: unknown; scad?: unknown; report?: unknown; error?: unknown; errors?: unknown } | null;
  try {
    const res = await fetch(`${BASE}/cad/build`, {
      method: "POST",
      headers: HEADERS,
      body: JSON.stringify({ program, values }),
      signal: AbortSignal.timeout(CAD_TIMEOUT_MS),
      cache: "no-store",
    });
    status = res.status;
    const text = await res.text().catch(() => "");
    if (isPaused(text)) throw new BackendOfflineError(PAUSED());
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  } catch (err) {
    if (err instanceof BackendOfflineError) throw err; // already says what is wrong (a paused engine)
    throw new BackendOfflineError(err instanceof Error && err.name === "TimeoutError" ? TOO_SLOW : OFFLINE);
  }

  const said = body && typeof body.error === "string" ? body.error : "";
  if (status === 422) {
    const errors = body && Array.isArray(body.errors) ? body.errors.filter((e): e is string => typeof e === "string") : [];
    throw new CadProgramError(said || "The shape program could not be built.", errors.length ? errors : [said || "the program is not valid"]);
  }
  if (status < 200 || status >= 300) {
    throw new BackendOfflineError(`The 3D engine could not build this shape (it answered with error ${status}${said ? `: ${said}` : ""}). Try again in a moment.`);
  }
  const stl = body && typeof body.stl_b64 === "string" ? Buffer.from(body.stl_b64, "base64") : null;
  if (!body || !stl || typeof body.scad !== "string" || !body.report || typeof body.report !== "object" || !isBinaryStl(stl)) {
    throw new BackendOfflineError("The 3D engine gave an answer the app could not read. Check that the backend is up to date, then try again.");
  }

  const build: CadBuild = { hash, stl_b64: body.stl_b64 as string, scad: body.scad, report: body.report as PrintReport };
  try {
    await fsp.mkdir(MESH_DIR, { recursive: true });
    await writeAtomic(join(MESH_DIR, `${hash}.stl`), stl);
    await writeAtomic(join(MESH_DIR, `${hash}.json`), JSON.stringify({ scad: build.scad, report: build.report }));
  } catch (err) {
    console.error("Could not write the mesh cache:", err); // the build itself is still good
  }
  return build;
}

/** Binary STL: an 80-byte header, a triangle count, then 50 bytes per triangle. */
function isBinaryStl(stl: Buffer): boolean {
  return stl.length >= 84 && stl.length === 84 + 50 * stl.readUInt32LE(80);
}

/** Write to a temporary file and rename it, so a reader never sees half a file. */
async function writeAtomic(file: string, data: string | Buffer) {
  const tmp = `${file}.${process.pid}.${randomBytes(4).toString("hex")}.tmp`;
  await fsp.writeFile(tmp, data);
  await fsp.rename(tmp, file);
}

/**
 * The cached binary STL of a built mesh, or null when there is none.
 * (Typed as a Uint8Array over a plain ArrayBuffer so it can be handed straight to `new Response()`.)
 */
export async function readMesh(hash: string): Promise<Uint8Array<ArrayBuffer> | null> {
  if (typeof hash !== "string" || !HASH.test(hash)) return null; // never let a made-up hash reach the file system
  try {
    return await fsp.readFile(join(MESH_DIR, `${hash}.stl`));
  } catch {
    return null;
  }
}

/** The OpenSCAD source and printability report cached beside a built mesh, or null when there is none. */
export async function readBuildMeta(hash: string): Promise<{ scad: string; report: PrintReport } | null> {
  if (typeof hash !== "string" || !HASH.test(hash)) return null;
  try {
    const j = JSON.parse(await fsp.readFile(join(MESH_DIR, `${hash}.json`), "utf8")) as { scad?: unknown; report?: unknown } | null;
    if (!j || typeof j.scad !== "string" || !j.report || typeof j.report !== "object") return null;
    return { scad: j.scad, report: j.report as PrintReport };
  } catch {
    return null;
  }
}

// ---------- the model taken apart, for the viewer ----------

const splitting = new Map<string, Promise<CadParts>>();
const PARTS_VERSION = "p2"; // bump when the backend's way of splitting changes

/**
 * The model split into its parts (and the listed openings filled), for the product look and
 * the break-down in the viewer. Cached on disk beside the mesh, so it still shows with the
 * backend off. Throws CadProgramError or BackendOfflineError as buildCad does.
 */
export async function cadParts(program: ShapeProgram, values: Record<string, number> | undefined, inlays: number[]): Promise<CadParts> {
  const hash = cadHash(program, values);
  const key = `${hash}.${PARTS_VERSION}.${createHash("sha256").update(inlays.join(",")).digest("hex").slice(0, 8)}`;
  const file = join(MESH_DIR, `${key}.parts.json`);
  try {
    const cached = JSON.parse(await fsp.readFile(file, "utf8")) as CadParts;
    if (Array.isArray(cached?.pieces)) return cached;
  } catch {
    // not cached yet
  }
  let run = splitting.get(key);
  if (!run) {
    run = requestParts(hash, file, program, effectiveValues(program, values), inlays).finally(() => splitting.delete(key));
    splitting.set(key, run);
  }
  return run;
}

async function requestParts(hash: string, file: string, program: ShapeProgram, values: Record<string, number>, inlays: number[]): Promise<CadParts> {
  let status: number;
  let body: { pieces?: unknown; error?: unknown; errors?: unknown } | null;
  try {
    const res = await fetch(`${BASE}/cad/parts`, {
      method: "POST",
      headers: HEADERS,
      body: JSON.stringify({ program, values, inlays }),
      signal: AbortSignal.timeout(CAD_TIMEOUT_MS),
      cache: "no-store",
    });
    status = res.status;
    const text = await res.text().catch(() => "");
    if (isPaused(text)) throw new BackendOfflineError(PAUSED());
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  } catch (err) {
    if (err instanceof BackendOfflineError) throw err; // already says what is wrong (a paused engine)
    throw new BackendOfflineError(err instanceof Error && err.name === "TimeoutError" ? TOO_SLOW : OFFLINE);
  }
  const said = body && typeof body.error === "string" ? body.error : "";
  if (status === 422) {
    const errors = body && Array.isArray(body.errors) ? body.errors.filter((e): e is string => typeof e === "string") : [];
    throw new CadProgramError(said || "The shape program could not be built.", errors.length ? errors : [said || "the program is not valid"]);
  }
  if (status === 404) throw new BackendOfflineError("The 3D engine is out of date and cannot take a model apart. Restart it (npm run dev:all) to get the newest version.");
  if (status < 200 || status >= 300 || !body || !Array.isArray(body.pieces)) {
    throw new BackendOfflineError(`The 3D engine could not take this model apart (error ${status}${said ? `: ${said}` : ""}).`);
  }
  const pieces = (body.pieces as CadPiece[]).filter((p) => p && typeof p.stl_b64 === "string" && Number.isInteger(p.part) && isBinaryStl(Buffer.from(p.stl_b64, "base64")));
  const parts: CadParts = { hash, pieces };
  try {
    await fsp.mkdir(MESH_DIR, { recursive: true });
    await writeAtomic(file, JSON.stringify(parts));
  } catch (err) {
    console.error("Could not write the parts cache:", err);
  }
  return parts;
}
