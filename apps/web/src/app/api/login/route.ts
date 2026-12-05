import { NextResponse } from "next/server";

import { authenticate, normalizeEmail, passwordError } from "@/lib/accounts";
import { createSessionCookie } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: { email?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }

  const email = normalizeEmail(typeof body.email === "string" ? body.email : "");
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || passwordError(password)) {
    await new Promise((r) => setTimeout(r, 600));
    return NextResponse.json({ error: "That email and password don't match." }, { status: 401 });
  }

  const result = await authenticate({ email, password });
  if ("error" in result) {
    if (result.status === 401) await new Promise((r) => setTimeout(r, 600));
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  const cookie = await createSessionCookie(result.account.id, result.account.sessionVersion);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(cookie.name, cookie.value, cookie.options);
  return res;
}
