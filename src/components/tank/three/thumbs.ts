// Thumbnails of built 3D models. A page can show dozens, and browsers allow only a few WebGL
// contexts, so every thumbnail is drawn by ONE shared offscreen renderer (stage.ts), one at a
// time, and kept in memory as a PNG data URL by mesh hash and size.
// three.js is loaded only when the first thumbnail is needed.
import { loadMesh } from "./meshes";

const cache = new Map<string, Promise<string | null>>();
let queue: Promise<unknown> = Promise.resolve();

async function draw(hash: string, size: number): Promise<string | null> {
  const bytes = await loadMesh(hash);
  const stage = await import("./stage");
  return stage.renderThumb(bytes, size);
}

/**
 * A transparent PNG of the mesh with this hash, `size` CSS pixels square (drawn at twice that),
 * from a three-quarter view with the viewer's lighting. Null when the mesh is not in the cache
 * or the browser has no WebGL. Other screens use this for image exports too.
 */
export function getThumbDataUrl(hash: string, size = 72): Promise<string | null> {
  if (typeof window === "undefined" || !hash) return Promise.resolve(null);
  const key = `${hash}:${size}`;
  let hit = cache.get(key);
  if (!hit) {
    const job = queue.then(() => draw(hash, size)).catch(() => null);
    queue = job;
    hit = job;
    cache.set(key, hit);
    void hit.then((url) => {
      if (url === null) cache.delete(key); // try again next time
    });
  }
  return hit;
}
