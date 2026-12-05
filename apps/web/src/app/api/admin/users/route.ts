import { NextResponse } from "next/server";

import { accountFromRequest, isRole, passwordError, updateAccount } from "@/lib/accounts";

export const runtime = "nodejs";

/**
 * Change a role, turn an account off, or set a password.
 * Reviewers can see the list. Only an admin can post here.
 */
export async function POST(request: Request) {
  const actor = await accountFromRequest(request);
  if (!actor) return NextResponse.json({ error: "not signed in" }, { status: 401 });

  let body: { userId?: unknown; role?: unknown; disabled?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }

  const targetId = typeof body.userId === "string" ? body.userId : "";
  if (targetId.length < 30 || targetId.length > 40) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  if (body.role !== undefined && !isRole(body.role)) {
    return NextResponse.json({ error: "unknown role" }, { status: 400 });
  }
  if (body.disabled !== undefined && typeof body.disabled !== "boolean") {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }

  const password = typeof body.password === "string" ? body.password : undefined;
  if (password !== undefined) {
    const weak = passwordError(password);
    if (weak) return NextResponse.json({ error: weak }, { status: 400 });
  }

  const result = await updateAccount({
    actor,
    targetId,
    role: isRole(body.role) ? body.role : undefined,
    disabled: typeof body.disabled === "boolean" ? body.disabled : undefined,
    password,
  });
  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true });
}
