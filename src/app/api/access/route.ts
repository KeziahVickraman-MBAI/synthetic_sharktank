// The access-code check. GET: does this visitor already have access? POST: try a code.
// The submitted code is never logged or echoed back.
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, ACCESS_MAX_AGE, codeMatches, createToken, verifyToken } from "@/lib/access";

// Wrong attempts per IP: at most 5 in 10 minutes. In memory, so it is per server instance
// (best effort on Vercel, where several instances may run).
const WINDOW_MS = 10 * 60 * 1000;
const MAX_WRONG = 5;
const wrong = new Map<string, number[]>();

function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "unknown").trim() || "unknown";
}

function recent(ip: string, now: number): number[] {
  const hits = (wrong.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (hits.length) wrong.set(ip, hits);
  else wrong.delete(ip);
  return hits;
}

export async function GET() {
  const jar = await cookies();
  return NextResponse.json({ ok: verifyToken(jar.get(ACCESS_COOKIE)?.value) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  const now = Date.now();
  const ip = clientIp(req);
  if (recent(ip, now).length >= MAX_WRONG) {
    return NextResponse.json({ error: "Too many tries. Please wait 10 minutes and try again." }, { status: 429 });
  }

  let code: unknown = null;
  try {
    code = ((await req.json()) as { code?: unknown })?.code;
  } catch {
    // An unreadable body counts as a wrong code.
  }

  const token = codeMatches(code) ? createToken(now) : null;
  if (!token) {
    wrong.set(ip, [...recent(ip, now), now]);
    return NextResponse.json({ error: "That code didn't work. Try again." }, { status: 401 });
  }

  wrong.delete(ip);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ACCESS_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_MAX_AGE,
  });
  return res;
}
