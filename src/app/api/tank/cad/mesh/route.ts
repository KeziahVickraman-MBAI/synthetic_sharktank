// The binary STL of a built mesh, straight from the disk cache (so it works with the backend off).
// The hash names the exact program and slider values, so the file behind a URL never changes
// and browsers may keep it for good.
import type { NextRequest } from "next/server";
import { tankHandle } from "@/lib/tank/api";
import { readMesh } from "@/lib/tank/backend";

export async function GET(req: NextRequest) {
  return tankHandle(async () => {
    const mesh = await readMesh(req.nextUrl.searchParams.get("hash") ?? "");
    if (!mesh) return Response.json({ error: "This 3D model has not been built yet, or its file is no longer in the cache." }, { status: 404 });
    return new Response(mesh, {
      headers: {
        "content-type": "model/stl",
        "content-length": String(mesh.byteLength),
        "cache-control": "public, max-age=31536000, immutable",
      },
    });
  });
}
