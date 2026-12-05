import { NextResponse } from "next/server";

import { registerAccount, cleanDisplayName, normalizeEmail, passwordError } from "@/lib/accounts";
import { accessCodeMatches, createSessionCookie } from "@/lib/session";

export const runtime = "nodejs";

/**
 * Create an account. The access code is the invitation; without it this
 * refuses, and Supabase's own public signup is off so there is no other door.
 */
export async function POST(request: Request) {
  let body: { name?: unknown; email?: unknown; password?: unknown; code?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }

  const displayName = cleanDisplayName(typeof body.name === "string" ? body.name : "");
  const email = normalizeEmail(typeof body.email === "string" ? body.email : "");
  const password = typeof body.password === "string" ? body.password : "";
  const code = typeof body.code === "string" ? body.code : "";

  if (!displayName) {
    return NextResponse.json({ error: "Add the name we should call you." }, { status: 400 });
  }
  if (!email) return NextResponse.json({ error: "That email doesn't look right." }, { status: 400 });
  const weak = passwordError(password);
  if (weak) return NextResponse.json({ error: weak }, { status: 400 });

  if (!accessCodeMatches(code)) {
    await new Promise((r) => setTimeout(r, 600));
    return NextResponse.json({ error: "That code doesn't look right." }, { status: 401 });
  }

  const result = await registerAccount({ email, password, displayName });
  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  const cookie = await createSessionCookie(result.account.id, result.account.sessionVersion);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(cookie.name, cookie.value, cookie.options);
  return res;
}
