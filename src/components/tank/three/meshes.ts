// Built meshes (binary STL) by hash, fetched once and kept in memory for the viewer and the
// thumbnails. No three.js here, so any screen can import it cheaply.
//
// The server keeps built meshes on its own disk. On a host without shared storage (Vercel) each
// server instance has its own temporary disk, so a mesh built by one instance can be missing on
// the next request. The browser knows each model's recipe (program and slider values) from the
// session, so on a miss it asks the server to build the same shape again (same recipe, same hash).
import type { ShapeProgram, TankSession } from "@/lib/tank/types";

const KEEP = 48;
const cache = new Map<string, Promise<ArrayBuffer>>();
const recipes = new Map<string, { program: ShapeProgram; values: Record<string, number> }>();

/** Note the recipe of every built model in this session, so a lost mesh can be built again. */
export function rememberRecipes(s: TankSession) {
  for (const i of s.ideas ?? []) {
    const m = i.model3d;
    if (m?.hash && m.program) recipes.set(m.hash, { program: m.program, values: m.values ?? {} });
  }
}

const LOST = "This 3D model is no longer in the cache. Build it again.";

async function fetchMesh(hash: string): Promise<ArrayBuffer> {
  const res = await fetch(`/api/tank/cad/mesh?hash=${encodeURIComponent(hash)}`);
  if (res.ok) return res.arrayBuffer();
  const recipe = recipes.get(hash);
  if (res.status !== 404 || !recipe) throw new Error(LOST);
  // Not on this server instance: build it again from the recipe.
  const again = await fetch("/api/tank/cad/build", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(recipe),
  });
  const body = (await again.json().catch(() => null)) as { stl_b64?: unknown; error?: unknown } | null;
  if (!again.ok || typeof body?.stl_b64 !== "string") {
    throw new Error(typeof body?.error === "string" ? body.error : LOST);
  }
  return decodeBase64(body.stl_b64);
}

export function loadMesh(hash: string): Promise<ArrayBuffer> {
  const hit = cache.get(hash);
  if (hit) {
    cache.delete(hash); // move to the newest end
    cache.set(hash, hit);
    return hit;
  }
  const load = fetchMesh(hash);
  cache.set(hash, load);
  load.catch(() => cache.delete(hash));
  if (cache.size > KEEP) cache.delete(cache.keys().next().value as string);
  return load;
}

/** Base64 (as the build route returns it) to bytes. */
export function decodeBase64(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}
