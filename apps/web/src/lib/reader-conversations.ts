/**
 * A reader's own conversations.
 *
 * Reads, so a failure here is allowed to surface — an empty list that is
 * actually a broken query would look like they had never talked to the guide.
 * Writes stay in store.ts, which must never throw into a live turn.
 *
 * There is no delete. These rows are the eval set (GUARDRAILS §7) until that
 * suite exists, and a first-use conversation cannot be collected twice. A
 * later share step can hang off the same id; nothing here publishes one.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import {
  isConversationId,
  titlesByConversation,
  type StoredMessage,
} from "@/lib/transcript-view";

function db(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export interface ConversationListItem {
  id: string;
  title: string;
  lastAt: string;
}

/**
 * Newest first. Null when capture is off, so the page can say so instead of
 * showing an empty shelf. Conversations with no reader line are omitted —
 * they never became a conversation anyone could resume.
 */
export async function listOwnedConversations(
  userId: string,
): Promise<ConversationListItem[] | null> {
  const supabase = db();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("conversations")
    .select("id, last_at")
    .eq("user_id", userId)
    .order("last_at", { ascending: false })
    .limit(40);
  if (error) throw error;

  const convos = (data ?? []) as { id: string; last_at: string }[];
  if (convos.length === 0) return [];

  const { data: lines, error: lineError } = await supabase
    .from("messages")
    .select("conversation_id, content, created_at")
    .in(
      "conversation_id",
      convos.map((c) => c.id),
    )
    .eq("role", "reader")
    .order("created_at", { ascending: true })
    .limit(1000);
  if (lineError) throw lineError;

  const titles = titlesByConversation(
    (lines ?? []) as { conversation_id: string; content: string; created_at: string }[],
  );

  return convos.flatMap((c) => {
    const title = titles.get(c.id);
    if (!title) return [];
    return [{ id: c.id, title, lastAt: c.last_at }];
  });
}

interface MessageRow {
  id: string;
  role: string;
  content: string;
  citations: { status: string; reference: string | null; raw: string; reason: string | null }[] | null;
}

/**
 * The messages of one conversation, if this account owns it.
 * Null when the id is not theirs or not a conversation — the two cases
 * look the same on purpose.
 */
export async function loadOwnedMessages(
  userId: string,
  id: string,
): Promise<StoredMessage[] | null> {
  if (!isConversationId(id)) return null;
  const supabase = db();
  if (!supabase) return null;

  const { data: owned, error: ownedError } = await supabase
    .from("conversations")
    .select("id")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (ownedError) throw ownedError;
  if (!owned) return null;

  const { data, error } = await supabase
    .from("messages")
    .select("id, role, content, citations(status, reference, raw, reason)")
    .eq("conversation_id", id)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });
  if (error) throw error;

  const out: StoredMessage[] = [];
  for (const row of (data ?? []) as MessageRow[]) {
    if (row.role !== "reader" && row.role !== "guide" && row.role !== "crisis") continue;
    out.push({
      id: row.id,
      role: row.role,
      content: row.content,
      citations: row.citations ?? undefined,
    });
  }
  return out;
}
