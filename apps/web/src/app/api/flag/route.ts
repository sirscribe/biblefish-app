import { accountFromRequest } from "@/lib/accounts";
import { isCapturing, recordFlag } from "@/lib/store";

export const runtime = "nodejs";

/**
 * A reader flagging a turn.
 *
 * The cheapest signal we will ever get. Weekly transcript review (GUARDRAILS §6)
 * reads everything, which works at twenty readers and stops working shortly
 * after; a flag is the reader pointing at the turn worth reading. Every defect
 * found in the alpha so far was found by a person noticing something, and none
 * of them by a test.
 *
 * Unlike the rest of transcript capture, this one reports failure. Everywhere
 * else silence is kindness — a lost bookkeeping row costs the reader nothing.
 * Here a lost row means someone took the trouble to tell us and we dropped it,
 * and then thanked them for it.
 */

const REASONS = ["inaccurate", "lecturing", "insensitive", "other"] as const;
type Reason = (typeof REASONS)[number];

const MAX_NOTE = 1000;

function readReason(raw: unknown): Reason | null {
  return typeof raw === "string" && (REASONS as readonly string[]).includes(raw)
    ? (raw as Reason)
    : null;
}

export async function POST(request: Request) {
  const account = await accountFromRequest(request);
  if (!account) return Response.json({ error: "not signed in" }, { status: 401 });

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "bad request" }, { status: 400 });
  }

  const reason = readReason(body.reason);
  if (!reason) return Response.json({ error: "unknown reason" }, { status: 400 });

  const conversationId =
    typeof body.conversationId === "string" && body.conversationId.length < 64
      ? body.conversationId
      : null;
  const turn = Number.isInteger(body.turn) ? (body.turn as number) : null;
  // The authoritative link. Absent when transcript capture lost the message, in
  // which case the flag still records that this reader hit this at this time.
  const messageId =
    typeof body.messageId === "string" && body.messageId.length < 64 ? body.messageId : null;
  const note =
    typeof body.note === "string" && body.note.trim() ? body.note.trim().slice(0, MAX_NOTE) : null;

  // Say so plainly rather than accepting a flag into nothing. A reader told
  // something to a deployment that cannot store it should not be told "thanks".
  if (!isCapturing()) {
    console.warn(`[flag:${reason}] ${account.displayName} — NOT SAVED, Supabase unconfigured`);
    return Response.json({ error: "not recording" }, { status: 503 });
  }

  const saved = await recordFlag({
    conversationId,
    messageId,
    turn,
    userId: account.id,
    readerName: account.displayName,
    reason,
    note,
  });

  if (!saved) return Response.json({ error: "not saved" }, { status: 500 });

  // Logged too, so a flag is visible in the Vercel log the moment it happens
  // rather than only at the next review.
  console.log(
    `[flag:${reason}] ${account.displayName} msg ${messageId ?? "?"}${note ? ` — ${note}` : ""}`,
  );

  return Response.json({ ok: true });
}
