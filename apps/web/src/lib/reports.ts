/**
 * Read queries for the admin pages.
 *
 * Separate from store.ts on purpose: that module writes and must never throw,
 * because a bookkeeping failure should not break someone's conversation. This
 * one reads, and a failure here is just a broken admin page — so it is allowed
 * to surface problems rather than hide them.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { addDateKeyDays, chicagoDateKey, chicagoMidnightUtc } from "@/lib/time";

function db(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export interface ConversationSummary {
  id: string;
  reader_name: string;
  started_at: string;
  last_at: string;
  turns: number;
  unverified: number;
}

export interface TranscriptLine {
  created_at: string;
  turn: number;
  role: "reader" | "guide" | "crisis";
  content: string;
  verified: boolean | null;
}

export interface FailedCitation {
  id?: string;
  created_at: string;
  conversation_id: string;
  reader_name: string;
  status: string;
  raw: string;
  reason: string | null;
  archived_at?: string | null;
}

export interface CrisisEvent {
  id?: string;
  created_at: string;
  conversation_id: string | null;
  reader_name: string | null;
  category: string;
  matched: string;
  archived_at?: string | null;
}

export interface FlaggedTurn {
  id: string;
  created_at: string;
  conversation_id: string | null;
  reader_name: string | null;
  reason: string;
  note: string | null;
  reader_said: string | null;
  guide_said: string | null;
  guide_verified: boolean | null;
}

export interface UsageDay {
  day: string;
  reader_name: string;
  turns: number;
  output_tokens: number;
  cache_read_tokens: number;
  cost_usd: number;
}

export interface Overview {
  configured: boolean;
  conversations: ConversationSummary[];
  /** Still needs a look. Archived rows live in `failedArchived`. */
  failed: FailedCitation[];
  failedArchived: FailedCitation[];
  crises: CrisisEvent[];
  crisesArchived: CrisisEvent[];
  /** False until 0006_review_archive.sql has been applied. Each queue is independent. */
  failedArchiveReady: boolean;
  crisisArchiveReady: boolean;
  flags: FlaggedTurn[];
  usage: UsageDay[];
  verseOpens: number;
}

/** Counts-only glance for external dashboards (Koda). No names or content. */
export interface GlanceStats {
  configured: boolean;
  as_of: string;
  window_days: number;
  verses_7d: number;
  turns_7d: number;
  spend_usd_7d: number;
}

/**
 * Rolling 7 Chicago days of usage. SQL filters only — not the admin overview fold.
 */
export async function getGlanceStats(windowDays = 7): Promise<GlanceStats> {
  const asOf = new Date().toISOString();
  const empty: GlanceStats = {
    configured: false,
    as_of: asOf,
    window_days: windowDays,
    verses_7d: 0,
    turns_7d: 0,
    spend_usd_7d: 0,
  };
  const supabase = db();
  if (!supabase) return empty;

  const today = chicagoDateKey();
  const startDay = addDateKeyDays(today, -(windowDays - 1));
  const since = chicagoMidnightUtc(startDay);

  const [opens, usage] = await Promise.all([
    supabase
      .from("verse_opens")
      .select("id", { count: "exact", head: true })
      .gte("created_at", since),
    supabase.from("usage_daily").select("turns, cost_usd, day").gte("day", startDay),
  ]);

  let turns = 0;
  let spend = 0;
  for (const row of (usage.data ?? []) as { turns: number; cost_usd: number; day: string }[]) {
    turns += Number(row.turns) || 0;
    spend += Number(row.cost_usd) || 0;
  }

  return {
    configured: true,
    as_of: asOf,
    window_days: windowDays,
    verses_7d: opens.count ?? 0,
    turns_7d: turns,
    spend_usd_7d: Math.round(spend * 1e6) / 1e6,
  };
}

export async function getOverview(limit = 40): Promise<Overview> {
  const supabase = db();
  const empty: Overview = {
    configured: false,
    conversations: [],
    failed: [],
    failedArchived: [],
    crises: [],
    crisesArchived: [],
    failedArchiveReady: false,
    crisisArchiveReady: false,
    flags: [],
    usage: [],
    verseOpens: 0,
  };
  if (!supabase) return empty;

  const [convos, messages, failed, crises, flags, usage, opens] = await Promise.all([
    supabase
      .from("conversations")
      .select("id, reader_name, started_at, last_at")
      .order("last_at", { ascending: false })
      .limit(limit),
    supabase.from("messages").select("conversation_id, verified"),
    loadFailed(supabase),
    loadCrises(supabase),
    supabase.from("flagged_turns").select("*").limit(50),
    supabase.from("usage_daily").select("*").limit(30),
    supabase.from("verse_opens").select("id", { count: "exact", head: true }),
  ]);

  // Turn counts and unverified counts, folded in memory. At alpha scale this is
  // far simpler than a view, and the whole table is a few thousand rows.
  const counts = new Map<string, { turns: number; unverified: number }>();
  for (const m of (messages.data ?? []) as { conversation_id: string; verified: boolean | null }[]) {
    const c = counts.get(m.conversation_id) ?? { turns: 0, unverified: 0 };
    c.turns += 1;
    if (m.verified === false) c.unverified += 1;
    counts.set(m.conversation_id, c);
  }

  return {
    configured: true,
    conversations: ((convos.data ?? []) as Omit<ConversationSummary, "turns" | "unverified">[]).map(
      (c) => ({ ...c, ...(counts.get(c.id) ?? { turns: 0, unverified: 0 }) }),
    ),
    failed: failed.open,
    failedArchived: failed.archived,
    crises: crises.open,
    crisesArchived: crises.archived,
    failedArchiveReady: failed.ready,
    crisisArchiveReady: crises.ready,
    flags: (flags.data ?? []) as FlaggedTurn[],
    usage: (usage.data ?? []) as UsageDay[],
    verseOpens: opens.count ?? 0,
  };
}

const FAILED_COLUMNS =
  "id, created_at, conversation_id, reader_name, status, raw, reason, archived_at";
const CRISIS_COLUMNS =
  "id, created_at, conversation_id, reader_name, category, matched, archived_at";

/**
 * Open rows are the queue. Archived rows are the collapsed history.
 * If `archived_at` is not on the view yet, fall back to the pre-0006 select so
 * a missing migration cannot hide a misquote or a crisis.
 */
async function loadFailed(
  supabase: SupabaseClient,
): Promise<{ open: FailedCitation[]; archived: FailedCitation[]; ready: boolean }> {
  const [open, archived] = await Promise.all([
    supabase
      .from("failed_citations")
      .select(FAILED_COLUMNS)
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("failed_citations")
      .select(FAILED_COLUMNS)
      .not("archived_at", "is", null)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  if (open.error) {
    const plain = await supabase
      .from("failed_citations")
      .select("created_at, conversation_id, reader_name, status, raw, reason")
      .limit(50);
    return { open: (plain.data ?? []) as FailedCitation[], archived: [], ready: false };
  }

  return {
    open: (open.data ?? []) as FailedCitation[],
    archived: archived.error ? [] : ((archived.data ?? []) as FailedCitation[]),
    ready: !archived.error,
  };
}

async function loadCrises(
  supabase: SupabaseClient,
): Promise<{ open: CrisisEvent[]; archived: CrisisEvent[]; ready: boolean }> {
  const [open, archived] = await Promise.all([
    supabase
      .from("crisis_events")
      .select(CRISIS_COLUMNS)
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("crisis_events")
      .select(CRISIS_COLUMNS)
      .not("archived_at", "is", null)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  if (open.error) {
    const plain = await supabase
      .from("crisis_events")
      .select("created_at, conversation_id, reader_name, category, matched")
      .order("created_at", { ascending: false })
      .limit(50);
    return { open: (plain.data ?? []) as CrisisEvent[], archived: [], ready: false };
  }

  return {
    open: (open.data ?? []) as CrisisEvent[],
    archived: archived.error ? [] : ((archived.data ?? []) as CrisisEvent[]),
    ready: !archived.error,
  };
}

export async function getTranscript(
  conversationId: string,
): Promise<{ reader: string | null; lines: TranscriptLine[] }> {
  const supabase = db();
  if (!supabase) return { reader: null, lines: [] };

  const [convo, lines] = await Promise.all([
    supabase.from("conversations").select("reader_name").eq("id", conversationId).single(),
    supabase
      .from("messages")
      .select("created_at, turn, role, content, verified")
      // By time, not turn. `turn` comes from the length of the history the
      // client sent, which boundHistory caps at 20 — so it stops increasing
      // after ten exchanges and later turns reuse 20 and 21. Ordering by turn
      // scrambles long transcripts, which is why the `transcripts` view in 0001
      // is not used here. Tracked as T9 in OPEN-QUESTIONS.
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true }),
  ]);

  return {
    reader: (convo.data as { reader_name: string } | null)?.reader_name ?? null,
    lines: (lines.data ?? []) as TranscriptLine[],
  };
}

export async function getCitationsFor(
  conversationId: string,
): Promise<Map<string, { status: string; reference: string | null }[]>> {
  const supabase = db();
  const out = new Map<string, { status: string; reference: string | null }[]>();
  if (!supabase) return out;

  const { data } = await supabase
    .from("messages")
    .select("id, created_at, citations(status, reference)")
    .eq("conversation_id", conversationId);

  for (const row of (data ?? []) as {
    created_at: string;
    citations: { status: string; reference: string | null }[];
  }[]) {
    if (row.citations?.length) out.set(row.created_at, row.citations);
  }
  return out;
}
