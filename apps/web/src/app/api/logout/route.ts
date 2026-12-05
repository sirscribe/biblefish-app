import { NextResponse } from "next/server";

import { clearedSessionCookie } from "@/lib/session";

export const runtime = "nodejs";

export async function POST() {
  const cookie = clearedSessionCookie();
  const res = NextResponse.json({ ok: true });
  res.cookies.set(cookie.name, cookie.value, cookie.options);
  return res;
}
