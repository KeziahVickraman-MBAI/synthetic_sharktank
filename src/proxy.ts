// Access gate (Next.js 16 "proxy", formerly middleware). Every route needs a valid sst_access cookie
// except the home page, the public report, static files and the two API routes the home page needs.
// Without it, pages redirect home and API routes return 401, so no one can skip the code and spend
// model credits.
import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, verifyToken } from "@/lib/access";

const PUBLIC_PATHS = new Set([
  "/",
  "/resources", // the method report linked from the home page footer; static, no model calls
  "/api/access",
  "/api/tank/status", // what is connected, shown on the home page; no model calls
  "/manifest.webmanifest",
  "/favicon.ico",
]);

// Files from public/: the Shark portraits, app icons and loose images at the root.
const PUBLIC_FILE = /^\/(?:sharks|icons)\/[^/]+$|^\/[^/]+\.(?:png|svg|ico|jpe?g|webp|txt)$/;

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC_PATHS.has(pathname) || PUBLIC_FILE.test(pathname)) return NextResponse.next();
  if (verifyToken(req.cookies.get(ACCESS_COOKIE)?.value)) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Access code required. Go back to the home page and enter it." }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/", req.url));
}

export const config = {
  // Build output and image optimisation are always public.
  matcher: ["/((?!_next/static|_next/image).*)"],
};
