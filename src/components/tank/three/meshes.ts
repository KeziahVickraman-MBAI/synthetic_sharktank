// Built meshes (binary STL) by hash, fetched once and kept in memory for the viewer and the
// thumbnails. No three.js here, so any screen can import it cheaply.
const KEEP = 48;
const cache = new Map<string, Promise<ArrayBuffer>>();

export function loadMesh(hash: string): Promise<ArrayBuffer> {
  const hit = cache.get(hash);
  if (hit) {
    cache.delete(hash); // move to the newest end
    cache.set(hash, hit);
    return hit;
  }
  const load = fetch(`/api/tank/cad/mesh?hash=${encodeURIComponent(hash)}`).then((res) => {
    if (!res.ok) throw new Error("This 3D model is no longer in the cache. Build it again.");
    return res.arrayBuffer();
  });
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
