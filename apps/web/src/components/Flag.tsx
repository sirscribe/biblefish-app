"use client";

import { useState } from "react";

/**
 * Flag a turn.
 *
 * The roadmap calls this "the cheapest way to hear about a bad answer", and it
 * is: weekly transcript review reads everything, which works at twenty readers
 * and not at two hundred. A flag is the reader saying which turn to read.
 *
 * Design intent, since this sits inside the reading experience:
 *
 * - **Quiet until wanted.** One small line of text, no icon, no colour. A
 *   prominent complain button invites complaints and, worse, suggests we expect
 *   the guide to be wrong. It should be findable, not offered.
 * - **No free-text requirement.** A reason is one tap. The note is optional,
 *   because the tap alone already tells us which turn to read, and demanding an
 *   explanation is how feedback buttons go unused.
 * - **Never asks about them.** The reasons are about what the guide did, which
 *   is the same line GUARDRAILS §4 draws everywhere else: we ask about the text
 *   and about the guide, never about the reader's circumstances.
 */

const REASONS = [
  { key: "inaccurate", label: "Got something wrong" },
  { key: "lecturing", label: "Lectured instead of asking" },
  { key: "insensitive", label: "Felt wrong or intrusive" },
  { key: "other", label: "Something else" },
] as const;

type State = "idle" | "open" | "sending" | "sent" | "failed";

export function Flag({
  conversationId,
  messageId,
  turn,
}: {
  conversationId: string | null;
  /** The saved guide message. Null when transcript capture lost it. */
  messageId: string | null;
  /** Position in the conversation. Context only — see 0003_flags.sql. */
  turn: number;
}) {
  const [state, setState] = useState<State>("idle");
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState("");

  async function submit(chosen: string) {
    setReason(chosen);
    setState("sending");
    try {
      const res = await fetch("/api/flag", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          conversationId,
          messageId,
          turn,
          reason: chosen,
          note: note.trim() || null,
        }),
      });
      // A flag we failed to store must not be acknowledged. See the API route.
      setState(res.ok ? "sent" : "failed");
    } catch {
      setState("failed");
    }
  }

  if (state === "sent") {
    return (
      <p className="mt-3 text-[length:var(--text-micro)] text-ink-faint">
        Thank you — someone will read this turn.
      </p>
    );
  }

  if (state === "failed") {
    return (
      <p className="mt-3 text-[length:var(--text-micro)] text-ink-soft">
        That did not save, and we would rather say so than pretend. Please report this if it keeps
        happening.
      </p>
    );
  }

  if (state === "idle") {
    return (
      <button
        type="button"
        onClick={() => setState("open")}
        className="mt-3 text-[length:var(--text-micro)] text-ink-faint underline-offset-2 hover:text-ink-soft hover:underline"
      >
        Something off about this answer?
      </button>
    );
  }

  const busy = state === "sending";

  return (
    <div className="mt-3 rounded-[var(--radius-card)] border border-line bg-surface-sunk p-3">
      <p className="text-[length:var(--text-small)] text-ink-soft">What was off about it?</p>

      {/*
        * The note comes before the reasons because choosing a reason sends
        * immediately. With the order reversed, anyone who tapped first and then
        * typed would watch their note disappear with the panel.
        */}
      <label htmlFor={`note-${turn}`} className="sr-only">
        Anything you want to add
      </label>
      <textarea
        id={`note-${turn}`}
        rows={2}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        disabled={busy}
        placeholder="Anything you want to add (optional)"
        className="mt-2 w-full resize-none rounded-[var(--radius-input)] border border-line bg-surface px-3 py-2 text-[length:var(--text-small)] text-ink placeholder:text-ink-faint"
      />

      <div className="mt-2 flex flex-wrap gap-2">
        {REASONS.map((r) => (
          <button
            key={r.key}
            type="button"
            disabled={busy}
            onClick={() => void submit(r.key)}
            aria-busy={busy && reason === r.key}
            className="rounded-[var(--radius-chip)] border border-line bg-surface px-2.5 py-1 text-[length:var(--text-small)] text-ink transition-colors hover:border-accent hover:text-accent-ink disabled:opacity-50"
          >
            {r.label}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-[length:var(--text-micro)] text-ink-faint">
        Pick one and it sends.
      </p>

      <button
        type="button"
        onClick={() => setState("idle")}
        disabled={busy}
        className="mt-1 text-[length:var(--text-micro)] text-ink-faint underline-offset-2 hover:text-ink-soft hover:underline"
      >
        Never mind
      </button>
    </div>
  );
}
