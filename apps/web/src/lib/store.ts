/**
 * Transcript capture.
 *
 * Everything here is best-effort and must never break a conversation. If
 * Supabase is unconfigured, unreachable, or returns an error, the reader should
 * not be able to tell. Losing a transcript is a bad day for us; a failed turn
 * is a bad day for them, and their day matters more.
 *
 * Why it exists: GUARDRAILS §6 requires reading real transcripts weekly during
 * the alpha, and §7 requires building the eval suite from real conversations.
 * Neither is possible without this, and first-use conversations — the most
 * informative ones — cannot be collected twice.
 *
 * Privacy: this holds people's spiritual reflection. RLS is on with no policies
 * (see supabase/migrations/0001_transcripts.sql), so only the service role
 * reaches it. The service key is server-only and must never enter a browser
 * bundle — note the deliberate absence of a NEXT_PUBLIC_ prefix.
 *
 * Table privileges live in supabase/migrations/0002_grants.sql. RLS and GRANT
 * are separate gates in Postgres; 0001 set the first and forgot the second,
 * which is why every request came back 42501.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null | undefined;

function db(): SupabaseClient | null {
  if (client !== undefined) return client;

  // Either name works. NEXT_PUBLIC_SUPABASE_URL is the conventional one and
  // is what the Supabase dashboard hands you; the project URL is not secret.
  // The service key deliberately has no NEXT_PUBLIC_ prefix — it bypasses RLS
  // and must never reach a browser bundle.
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  // Supabase's modern secret keys (sb_secret_...) replace the legacy
  // service_role JWT and assume the same Postgres role, so either works.
  // Both are server-only. The publishable key is not used anywhere: the
  // browser never talks to Supabase, and a key that is not in circulation
  // cannot leak.
  const key =
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    console.warn("[store] Supabase not configured — transcripts are NOT being saved");
    client = null;
    return null;
  }

  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

export function isCapturing(): boolean {
  return db() !== null;
}

/** Swallow and log. Never let bookkeeping take down a conversation. */
async function attempt<T>(what: string, run: () => Promise<T>): Promise<T | null> {
  try {
    return await run();
  } catch (err) {
    console.error(`[store] ${what} failed`, err);
    return null;
  }
}

export interface CitationRecord {
  status: string;
  reference: string | null;
  raw: string;
  reason?: string | null;
}

/**
 * Start a conversation, or touch one this account already owns.
 *
 * An id that belongs to someone else is ignored and a new conversation is
 * opened. The client supplies the id, so trusting it would let one account
 * write into another's transcript.
 */
export async function openConversation(
  user: { id: string; displayName: string },
  existingId?: string | null,
): Promise<string | null> {
  const supabase = db();
  if (!supabase) return null;

  if (existingId) {
    const owned = await attempt("read conversation owner", async () => {
      const { data, error } = await supabase
        .from("conversations")
        .select("user_id")
        .eq("id", existingId)
        .maybeSingle();
      if (error) throw error;
      return (data as { user_id: string | null } | null)?.user_id ?? null;
    });
    if (owned === user.id) {
      await attempt("touch conversation", async () => {
        const { error } = await supabase
          .from("conversations")
          .update({ last_at: new Date().toISOString() })
          .eq("id", existingId);
        if (error) throw error;
      });
      await touchLastSeen(user.id);
      return existingId;
    }
  }

  const id = await attempt("open conversation", async () => {
    const { data, error } = await supabase
      .from("conversations")
      .insert({ reader_name: user.displayName, user_id: user.id })
      .select("id")
      .single();
    if (error) throw error;
    return (data as { id: string }).id;
  });
  if (id) await touchLastSeen(user.id);
  return id;
}

async function touchLastSeen(userId: string): Promise<void> {
  const supabase = db();
  if (!supabase) return;
  await attempt("touch last seen", async () => {
    const { error } = await supabase
      .from("profiles")
      .update({ last_seen_at: new Date().toISOString() })
      .eq("id", userId);
    if (error) throw error;
  });
}

export async function recordMessage(opts: {
  conversationId: string | null;
  turn: number;
  role: "reader" | "guide" | "crisis";
  content: string;
  verified?: boolean | null;
  citations?: readonly CitationRecord[];
  /** The row id, or null if the insert failed or capture is off. Flags use it. */
}): Promise<string | null> {
  const supabase = db();
  if (!supabase || !opts.conversationId) return null;

  const messageId = await attempt("record message", async () => {
    const { data, error } = await supabase
      .from("messages")
      .insert({
        conversation_id: opts.conversationId,
        turn: opts.turn,
        role: opts.role,
        content: opts.content,
        verified: opts.verified ?? null,
      })
      .select("id")
      .single();
    if (error) throw error;
    return (data as { id: string }).id;
  });

  if (!messageId || !opts.citations?.length) return messageId ?? null;

  await attempt("record citations", async () => {
    const { error } = await supabase.from("citations").insert(
      opts.citations!.map((c) => ({
        message_id: messageId,
        status: c.status,
        reference: c.reference,
        raw: c.raw,
        reason: c.reason ?? null,
      })),
    );
    if (error) throw error;
  });

  return messageId;
}

export async function recordCrisis(opts: {
  conversationId: string | null;
  userId: string;
  readerName: string;
  category: string;
  matched: string;
}): Promise<void> {
  const supabase = db();
  if (!supabase) return;

  await attempt("record crisis", async () => {
    const { error } = await supabase.from("crisis_events").insert({
      conversation_id: opts.conversationId,
      user_id: opts.userId,
      reader_name: opts.readerName,
      category: opts.category,
      matched: opts.matched,
    });
    if (error) throw error;
  });
}

/** The north-star metric. See GUARDRAILS §1. */
export async function recordVerseOpen(opts: {
  conversationId: string | null;
  reference: string;
  source: "inline" | "chip" | "deeplink";
}): Promise<void> {
  const supabase = db();
  if (!supabase || !opts.conversationId) return;

  await attempt("record verse open", async () => {
    const { error } = await supabase.from("verse_opens").insert({
      conversation_id: opts.conversationId,
      reference: opts.reference,
      source: opts.source,
    });
    if (error) throw error;
  });
}

export async function recordUsage(opts: {
  conversationId: string | null;
  userId: string;
  readerName: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
  costUsd: number;
}): Promise<void> {
  const supabase = db();
  if (!supabase) return;

  await attempt("record usage", async () => {
    const { error } = await supabase.from("usage_events").insert({
      conversation_id: opts.conversationId,
      user_id: opts.userId,
      reader_name: opts.readerName,
      input_tokens: opts.inputTokens,
      output_tokens: opts.outputTokens,
      cache_read_tokens: opts.cacheReadTokens,
      cache_creation_tokens: opts.cacheCreationTokens,
      cost_usd: opts.costUsd,
    });
    if (error) throw error;
  });
}

/**
 * Today's spend, in cents, for one reader and for everyone.
 *
 * The one query in this file that is *not* best-effort in spirit, because its
 * caller is a cost control rather than bookkeeping. It still cannot throw — see
 * the note in the chat route on why this fails open — but a null result means
 * "unknown", not "zero", and the caller has to decide what to do about that.
 * Returning zeros here would silently read as "nobody has spent anything",
 * which is the most expensive possible way to be wrong.
 *
 * Day boundaries are UTC, matching the `usage_daily` view's date_trunc.
 */
export async function spendTodayCents(
  userId: string,
): Promise<{ userCents: number; totalCents: number } | null> {
  const supabase = db();
  if (!supabase) return null;

  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);

  return attempt("read today's spend", async () => {
    const { data, error } = await supabase
      .from("usage_events")
      .select("user_id, cost_usd")
      .gte("created_at", since.toISOString());
    if (error) throw error;

    let user = 0;
    let total = 0;
    for (const row of data ?? []) {
      // numeric(10,6) arrives as a string from PostgREST.
      const usd = Number(row.cost_usd) || 0;
      total += usd;
      if (row.user_id === userId) user += usd;
    }
    return { userCents: user * 100, totalCents: total * 100 };
  });
}

/**
 * A reader flagging a turn.
 *
 * Best-effort like the rest of this file, with one difference in the failure
 * mode that the caller has to handle: if this is lost, the reader has told us
 * something and we have thrown it away. So the route reports failure rather than
 * showing a cheerful confirmation — the one place in this module where silence
 * is not the kind thing.
 */
export async function recordFlag(opts: {
  conversationId: string | null;
  /** The guide message being flagged. See 0003 on why this, and not the turn. */
  messageId: string | null;
  turn: number | null;
  userId: string;
  readerName: string;
  reason: "inaccurate" | "lecturing" | "insensitive" | "other";
  note: string | null;
}): Promise<boolean> {
  const supabase = db();
  if (!supabase) return false;

  const ok = await attempt("record flag", async () => {
    const { error } = await supabase.from("flags").insert({
      conversation_id: opts.conversationId,
      message_id: opts.messageId,
      turn: opts.turn,
      user_id: opts.userId,
      reader_name: opts.readerName,
      reason: opts.reason,
      note: opts.note,
    });
    if (error) throw error;
    return true;
  });

  return ok === true;
}
