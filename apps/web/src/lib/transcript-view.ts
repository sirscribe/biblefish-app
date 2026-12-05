/**
 * Turn a stored transcript back into what the reader saw.
 *
 * The rows hold the guide's words and the references, never the verse text.
 * Text is resolved again from the Berean Standard Bible, the same database
 * the live turn uses, so a reopened conversation cannot drift into a quote
 * we did not verify.
 *
 * A passage the reader named is shown above the reply that followed it,
 * matching the live stream: the chat route sends those passages on the
 * guide turn, not on the reader's own line.
 */

import { parseReferences, type PassageRef } from "@biblefish/bible";
import { passagesRequested, type TextResolver } from "@biblefish/core";

export interface StoredCitation {
  status: string;
  reference: string | null;
  raw: string;
  reason?: string | null;
}

export interface StoredMessage {
  id: string;
  role: "reader" | "guide" | "crisis";
  content: string;
  citations?: readonly StoredCitation[];
}

export interface TranscriptPassage {
  ref: PassageRef;
  text: string;
  note?: string;
}

export interface TranscriptCitation {
  status: string;
  reference: PassageRef | null;
  raw: string;
  text: string | null;
  note: string | null;
}

export interface TranscriptEntry {
  id: string;
  role: "reader" | "guide" | "crisis";
  text: string;
  passages?: TranscriptPassage[];
  citations?: TranscriptCitation[];
}

const HIDDEN = new Set(["unresolvable", "misquoted"]);

async function rehydrate(
  citation: StoredCitation,
  resolver: TextResolver,
): Promise<TranscriptCitation> {
  const parsed = citation.reference
    ? (parseReferences(citation.reference).refs[0]?.ref ?? null)
    : null;
  if (!parsed || HIDDEN.has(citation.status)) {
    return {
      status: citation.status,
      reference: null,
      raw: citation.raw,
      text: null,
      note: citation.reason ?? null,
    };
  }

  const resolved = await resolver.getPassage(parsed);
  if (resolved.status === "found") {
    return {
      status: citation.status,
      reference: parsed,
      raw: citation.raw,
      text: resolved.text,
      note: null,
    };
  }
  if (resolved.status === "omitted") {
    return {
      status: citation.status,
      reference: parsed,
      raw: citation.raw,
      text: "",
      note: resolved.note,
    };
  }
  return {
    status: citation.status,
    reference: null,
    raw: citation.raw,
    text: null,
    note: citation.reason ?? null,
  };
}

export async function assembleTranscript(
  messages: readonly StoredMessage[],
  resolver: TextResolver,
): Promise<TranscriptEntry[]> {
  const entries: TranscriptEntry[] = [];
  let pending: TranscriptPassage[] | undefined;

  for (const message of messages) {
    if (message.role === "reader") {
      entries.push({ id: message.id, role: "reader", text: message.content });
      const asked = await passagesRequested(message.content, resolver);
      pending = asked.length > 0 ? asked.map((p) => ({ ...p })) : undefined;
      continue;
    }

    if (message.role === "crisis") {
      entries.push({ id: message.id, role: "crisis", text: message.content });
      pending = undefined;
      continue;
    }

    const citations = await Promise.all(
      (message.citations ?? []).map((c) => rehydrate(c, resolver)),
    );
    entries.push({
      id: message.id,
      role: "guide",
      text: message.content,
      passages: pending,
      citations: citations.length > 0 ? citations : undefined,
    });
    pending = undefined;
  }

  return entries;
}

/** The list label: the reader's first line, one row, clipped. */
export function conversationTitle(text: string): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (!flat) return "Conversation";
  if (flat.length <= 72) return flat;
  return `${flat.slice(0, 71).trimEnd()}…`;
}

/**
 * First reader line of each conversation. Later lines are a continuation,
 * not a new title. Rows may arrive in any order.
 */
export function titlesByConversation(
  rows: readonly { conversation_id: string; content: string; created_at: string }[],
): Map<string, string> {
  const sorted = [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const titles = new Map<string, string>();
  for (const row of sorted) {
    if (titles.has(row.conversation_id)) continue;
    titles.set(row.conversation_id, conversationTitle(row.content));
  }
  return titles;
}

/** Conversation ids are uuids. Anything else is not a lookup. */
export function isConversationId(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}
