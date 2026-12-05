/**
 * Session cookie for a real account.
 *
 * The cookie carries an id and a session version, nothing else. The name,
 * role, and whether the account is still on all live in the profile row, so
 * a role change or a disable applies on the next request. See ADR-026.
 *
 * The access code is not in here. It is checked once, at signup.
 */

const COOKIE = "bf_pass";
const MAX_AGE_DAYS = 30;

function requireSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error(
      "SESSION_SECRET is missing or too short. Set it in .env.local — any long random string.",
    );
  }
  return secret;
}

async function sign(payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(requireSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return Buffer.from(mac).toString("base64url");
}

/** Constant-time compare, so a wrong code cannot be found a byte at a time. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function accessCodeMatches(supplied: string): boolean {
  const expected = process.env.ACCESS_CODE;
  if (!expected) return false;
  return safeEqual(supplied.trim(), expected.trim());
}

interface Token {
  readonly userId: string;
  readonly v: number;
  readonly issuedAt: number;
}

export interface SessionCookie {
  name: string;
  value: string;
  options: {
    httpOnly: boolean;
    sameSite: "lax";
    secure: boolean;
    path: string;
    maxAge: number;
  };
}

function cookieOptions(maxAge: number): SessionCookie["options"] {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

export async function createSessionCookie(
  userId: string,
  sessionVersion: number,
): Promise<SessionCookie> {
  const payload = JSON.stringify({
    userId,
    v: sessionVersion,
    issuedAt: Date.now(),
  } satisfies Token);
  const encoded = Buffer.from(payload).toString("base64url");
  const value = `${encoded}.${await sign(encoded)}`;
  return {
    name: COOKIE,
    value,
    options: cookieOptions(MAX_AGE_DAYS * 24 * 60 * 60),
  };
}

/** Verify a cookie. Returns null for anything tampered with, expired, or shaped like the old name-only cookie. */
export async function openSession(
  value: string | undefined,
): Promise<{ userId: string; sessionVersion: number } | null> {
  if (!value) return null;
  const dot = value.lastIndexOf(".");
  if (dot < 1) return null;

  const encoded = value.slice(0, dot);
  const mac = value.slice(dot + 1);
  if (!safeEqual(mac, await sign(encoded))) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Partial<Token>;
    if (typeof parsed.userId !== "string" || typeof parsed.v !== "number") return null;
    if (typeof parsed.issuedAt !== "number") return null;
    if (Date.now() - parsed.issuedAt > MAX_AGE_DAYS * 24 * 60 * 60 * 1000) return null;
    return { userId: parsed.userId, sessionVersion: parsed.v };
  } catch {
    return null;
  }
}

export function clearedSessionCookie(): SessionCookie {
  return { name: COOKIE, value: "", options: cookieOptions(0) };
}

/** Read the session cookie out of a raw Cookie header. */
export function sessionCookieFrom(header: string | null): string | undefined {
  return (header ?? "")
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1);
}

export const SESSION_COOKIE_NAME = COOKIE;
