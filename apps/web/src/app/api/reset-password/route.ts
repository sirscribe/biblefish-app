import { NextResponse } from "next/server";

import { completePasswordReset } from "@/lib/accounts";

export const runtime = "nodejs";

/**
 * The recovery session was delivered to the browser. This attaches it to a
 * throwaway Supabase client, calls updateUser, and then sets our own cookie.
 */
export async function POST(request: Request) {
  let body: {
    password?: unknown;
    accessToken?: unknown;
    refreshToken?: unknown;
    code?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }

  const result = await completePasswordReset({
    password: typeof body.password === "string" ? body.password : "",
    accessToken: typeof body.accessToken === "string" ? body.accessToken : undefined,
    refreshToken: typeof body.refreshToken === "string" ? body.refreshToken : undefined,
    code: typeof body.code === "string" ? body.code : undefined,
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  if ("cookie" in result) {
    const res = NextResponse.json({ ok: true, signedIn: true });
    res.cookies.set(result.cookie.name, result.cookie.value, result.cookie.options);
    return res;
  }

  return NextResponse.json({ ok: true, signedIn: false });
}
