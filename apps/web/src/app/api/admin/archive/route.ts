import { NextResponse } from "next/server";

import { accountFromRequest, isStaff } from "@/lib/accounts";
import { parseArchiveRequest, setReviewArchived } from "@/lib/review-archive";

export const runtime = "nodejs";

/**
 * Archive or restore a failed citation or a crisis event.
 * Any staff member can do this: it is review housekeeping, not account admin.
 * The row is kept either way.
 */
export async function POST(request: Request) {
  const actor = await accountFromRequest(request);
  if (!actor) return NextResponse.json({ error: "not signed in" }, { status: 401 });
  if (!isStaff(actor.role)) return NextResponse.json({ error: "not allowed" }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }

  const parsed = parseArchiveRequest(body);
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const result = await setReviewArchived(parsed);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 500 });
  return NextResponse.json({ ok: true });
}
