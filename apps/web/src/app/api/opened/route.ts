import { accountFromRequest } from "@/lib/accounts";
import { recordVerseOpen } from "@/lib/store";

export const runtime = "nodejs";

/**
 * A reader looked at a passage.
 *
 * This is the north-star metric (GUARDRAILS §1): if verses opened falls while
 * session length rises, the product is failing at its purpose however good
 * engagement looks. Fired when a citation chip is expanded, and when someone
 * follows a deep link out to their own Bible app.
 */
export async function POST(request: Request) {
  if (!(await accountFromRequest(request))) {
    return Response.json({ error: "not signed in" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const reference = typeof body.reference === "string" ? body.reference.slice(0, 120) : "";
    const source = body.source === "chip" || body.source === "deeplink" ? body.source : null;
    const conversationId =
      typeof body.conversationId === "string" && body.conversationId.length < 64
        ? body.conversationId
        : null;

    if (reference && source) {
      await recordVerseOpen({ conversationId, reference, source });
    }
  } catch {
    // Metrics must never surface an error to a reader.
  }

  return Response.json({ ok: true });
}
