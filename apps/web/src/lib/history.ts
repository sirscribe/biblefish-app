/**
 * What a later turn is allowed to remember.
 *
 * Two different jobs live here, because both are about the transcript the
 * model sees and both are easy to get wrong in the component:
 *
 *   turnsForModel — the browser decides which on-screen entries are the
 *                   guide's words. Crisis cards and spend notices are the
 *                   app speaking, and replaying them makes the next request
 *                   continue a conversation the model was never in.
 *   boundHistory  — the server decides how much of whatever the client sent
 *                   is allowed through. The browser is not the boundary.
 */

import type { Turn } from "@biblefish/core";

/** How many prior turns a request may carry. A client cannot resend the whole session. */
export const MAX_HISTORY_TURNS = 20;

/**
 * Characters allowed in one prior turn. The same ceiling as a new message:
 * a guide reply is a few sentences, and anything past this is not a
 * conversation, it is a payload.
 */
export const MAX_TURN_CHARS = 4000;

/**
 * Stand-in for a crisis card.
 *
 * The reader saw the resources. The model must not, because a script full of
 * phone numbers is something it will paraphrase, and paraphrasing a crisis
 * line is worse than silence. It still has to know the study was stopped, or
 * the next message is met with a cheerful return to the passage. The CLI keeps
 * the full card for that second reason; the web sends this marker instead.
 */
const CRISIS_MARKER =
  "The study was stopped and the reader was shown crisis resources. Do not resume unless they clearly ask to return to the text.";

export function turnsForModel(
  entries: readonly { role: string; text: string }[],
): Turn[] {
  const out: Turn[] = [];
  for (const entry of entries) {
    if (entry.role === "reader") {
      out.push({ role: "user", content: entry.text });
      continue;
    }
    if (entry.role === "guide") {
      out.push({ role: "assistant", content: entry.text });
      continue;
    }
    if (entry.role === "crisis") {
      out.push({ role: "assistant", content: CRISIS_MARKER });
      continue;
    }
    if (entry.role === "notice") {
      // The app told them about the daily limit. Drop that notice and the
      // reader line it answered, so the model never hears about money and the
      // roles still alternate — two user messages in a row is a rejected call.
      const last = out[out.length - 1];
      if (last?.role === "user") out.pop();
    }
  }
  return out;
}

/** Keep a client-supplied history inside the caps. Invalid entries are ignored. */
export function boundHistory(raw: unknown): Turn[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (t): t is Turn =>
        !!t &&
        typeof t === "object" &&
        ((t as Turn).role === "user" || (t as Turn).role === "assistant") &&
        typeof (t as Turn).content === "string",
    )
    .slice(-MAX_HISTORY_TURNS)
    .map((t) => ({ role: t.role, content: t.content.slice(0, MAX_TURN_CHARS) }));
}
