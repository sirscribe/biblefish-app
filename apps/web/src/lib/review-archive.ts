/**
 * Hide a reviewed failure or crisis from the open admin queue.
 *
 * The row stays. Deleting it would throw away the misquote or the phrase that
 * matched, which is the material weekly review and pattern tuning are for.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type ReviewKind = "citation" | "crisis";

export interface ArchiveRequest {
  kind: ReviewKind;
  ids: string[];
  archived: boolean;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseArchiveRequest(body: unknown): ArchiveRequest | { error: string } {
  if (!body || typeof body !== "object") return { error: "bad request" };
  const rec = body as Record<string, unknown>;
  if (rec.kind !== "citation" && rec.kind !== "crisis") return { error: "bad request" };
  if (typeof rec.archived !== "boolean") return { error: "bad request" };
  if (!Array.isArray(rec.ids) || rec.ids.length === 0 || rec.ids.length > 50) {
    return { error: "bad request" };
  }
  const ids: string[] = [];
  for (const id of rec.ids) {
    if (typeof id !== "string" || !UUID.test(id) || ids.includes(id)) return { error: "bad request" };
    ids.push(id);
  }
  return { kind: rec.kind, ids, archived: rec.archived };
}

function db(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function setReviewArchived(
  input: ArchiveRequest,
): Promise<{ ok: true } | { error: string }> {
  const supabase = db();
  if (!supabase) return { error: "Supabase is not configured." };

  const table = input.kind === "citation" ? "citations" : "crisis_events";
  const archivedAt = input.archived ? new Date().toISOString() : null;
  let query = supabase.from(table).update({ archived_at: archivedAt }).in("id", input.ids);
  if (input.kind === "citation") query = query.in("status", ["misquoted", "unresolvable"]);

  const { error } = await query;
  if (!error) return { ok: true };
  if (error.code === "42703" || error.code === "PGRST204") {
    return { error: "Run supabase/migrations/0006_review_archive.sql in the SQL editor first." };
  }
  return { error: "Couldn't update that." };
}
