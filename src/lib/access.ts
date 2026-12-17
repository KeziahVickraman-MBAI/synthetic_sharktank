// The access-code gate: a signed, expiring token in an httpOnly cookie.
// Used by src/proxy.ts and src/app/api/access/route.ts (both run on Node). The code and the
// secret are read from the environment only and never reach the browser.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const ACCESS_COOKIE = "sst_access";
export const ACCESS_MAX_AGE = 60 * 60 * 24 * 7; // 7 days, in seconds

function secret(): string | null {
  const s = process.env.ACCESS_SECRET;
  return s && s.length > 0 ? s : null;
}

function sign(payload: string, key: string): string {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

/** Hash both sides first so timingSafeEqual never sees different lengths. */
function sameString(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

/** True when the submitted code matches ACCESS_CODE. Fails closed if ACCESS_CODE is unset. */
export function codeMatches(submitted: unknown): boolean {
  const expected = process.env.ACCESS_CODE;
  if (!expected || typeof submitted !== "string" || submitted.length === 0) return false;
  return sameString(submitted, expected);
}

/** A token "<expiry seconds>.<hmac>", or null if ACCESS_SECRET is unset. */
export function createToken(now = Date.now()): string | null {
  const key = secret();
  if (!key) return null;
  const exp = String(Math.floor(now / 1000) + ACCESS_MAX_AGE);
  return `${exp}.${sign(exp, key)}`;
}

/** True for an unexpired token signed with ACCESS_SECRET. Fails closed if the secret is unset. */
export function verifyToken(token: string | undefined | null, now = Date.now()): boolean {
  const key = secret();
  if (!key || !token) return false;
  const dot = token.indexOf(".");
  if (dot <= 0) return false;
  const exp = token.slice(0, dot);
  const mac = token.slice(dot + 1);
  if (!/^\d+$/.test(exp) || Number(exp) * 1000 <= now) return false;
  return sameString(mac, sign(exp, key));
}
