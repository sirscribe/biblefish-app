import { NextResponse } from "next/server";

import { normalizeEmail, requestPasswordReset } from "@/lib/accounts";
import { RESET_LINK_SENT, resetRedirectFrom } from "@/lib/password-reset";

export const runtime = "nodejs";

/**
 * Always the same response. The sentence is the whole API: a different status
 * for an unknown address would answer the question a stranger is asking.
 */
export async function POST(request: Request) {
  let body: { email?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    // Still the same sentence.
  }

  const email = normalizeEmail(typeof body.email === "string" ? body.email : "");
  const redirectTo = resetRedirectFrom(request.headers.get("origin"), request.headers.get("host"));
  if (email && redirectTo) await requestPasswordReset(email, redirectTo);

  return NextResponse.json({ message: RESET_LINK_SENT });
}
