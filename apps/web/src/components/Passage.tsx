"use client";

import { useState } from "react";

import { bibleComUrl, formatRef, type PassageRef } from "@biblefish/bible";

/**
 * Report that a reader looked at a passage — the north-star metric
 * (GUARDRAILS §1). Fire-and-forget; a metric must never interrupt reading.
 */
export function reportOpened(
  reference: string,
  source: "chip" | "deeplink",
  conversationId: string | null,
): void {
  void fetch("/api/opened", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ reference, source, conversationId }),
    keepalive: true,
  }).catch(() => {});
}

/**
 * The serialized shape the chat route sends down. It is `PassageRef` itself —
 * aliased rather than redeclared, because this file used to carry its own copy
 * of the type *and* its own copies of `formatRef` and `bibleComUrl`. The deep
 * link was wrong in both copies, and fixing one would have left the other
 * broken. @biblefish/bible is the single source of truth now; packages/bible
 * has no React, Next or DOM dependency, so a client component can import it
 * (ADR-006).
 */
export type PassageRefShape = PassageRef;

/**
 * Scripture, displayed.
 *
 * Text comes from our database, never from the model — see ADR-007. The
 * typeface is deliberately a different register from the guide's voice so a
 * reader can tell at a glance what is the Bible and what is us (docs/BRAND.md).
 */
export function Passage({
  reference,
  text,
  note,
  conversationId = null,
  onClose,
}: {
  reference: PassageRefShape;
  text: string;
  note?: string | null;
  conversationId?: string | null;
  /**
   * When set, the reference in the header closes the card. Used by citation
   * chips, where that same reference is already the control that opened it.
   */
  onClose?: () => void;
}) {
  const label = formatRef(reference);
  const titleClass =
    "text-[length:var(--text-micro)] font-medium uppercase tracking-[0.12em] text-ink";
  return (
    <figure className="my-4 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
      <figcaption className="flex items-center justify-between gap-3 border-b border-line bg-surface-sunk px-4 py-2">
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-expanded={true}
            aria-label={`Close ${label}`}
            title="Close"
            className={`${titleClass} cursor-pointer text-left transition-colors hover:text-accent-ink`}
          >
            {label}
          </button>
        ) : (
          <span className={titleClass}>{label}</span>
        )}
        <a
          href={bibleComUrl(reference)}
          target="_blank"
          rel="noreferrer"
          onClick={() => reportOpened(label, "deeplink", conversationId)}
          className="text-[length:var(--text-micro)] text-ink-faint underline-offset-2 hover:text-accent-ink hover:underline"
        >
          Open in your Bible app ↗
        </a>
      </figcaption>
      <div className="px-4 py-3">
        {text ? (
          <p className="scripture text-ink">{text}</p>
        ) : (
          <p className="text-[length:var(--text-small)] text-ink-soft">{note}</p>
        )}
      </div>
      <p className="px-4 pb-2 text-[length:var(--text-micro)] text-ink-faint">
        Berean Standard Bible · public domain
      </p>
    </figure>
  );
}

/**
 * A reference the guide cited, shown as a chip the reader can expand.
 *
 * This is the affordance the terminal never had. In the CLI we tried four
 * heuristics to guess which passage someone meant by "what does it say?" and
 * all four failed (ADR-017). Here the reader just taps the one they mean.
 *
 * The reference and the ↗ are separate targets on one pill. The reference
 * opens the verse here; tapping it again, or the reference in the open card's
 * header, closes it. The arrow leaves for the reader's Bible app, the same
 * link the expanded card offers, without requiring the card first.
 */
export function CitationChip({
  reference,
  text,
  note,
  conversationId = null,
}: {
  reference: PassageRefShape;
  text: string | null;
  note?: string | null;
  conversationId?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const label = formatRef(reference);

  return (
    <>
      <span className="inline-flex items-stretch rounded-[var(--radius-chip)] border border-line bg-surface-sunk text-[length:var(--text-small)] text-ink transition-colors hover:border-accent">
        <button
          type="button"
          onClick={() => {
            // Expanding is the reader choosing to read the text. Only counted on
            // the way open, so toggling does not inflate the number.
            if (!open) reportOpened(label, "chip", conversationId);
            setOpen((v) => !v);
          }}
          aria-expanded={open}
          className="inline-flex items-center gap-1.5 py-1.5 pl-2.5 pr-2 transition-colors hover:text-accent-ink"
        >
          <span
            aria-hidden
            className="inline-block h-1.5 w-1.5 rounded-full bg-[color:var(--color-verified)]"
          />
          {label}
          <span aria-hidden className="text-ink-faint">
            {open ? "−" : "+"}
          </span>
        </button>
        <a
          href={bibleComUrl(reference)}
          target="_blank"
          rel="noreferrer"
          aria-label={`Open ${label} in your Bible app`}
          title="Open in your Bible app"
          onClick={() => reportOpened(label, "deeplink", conversationId)}
          className="inline-flex min-w-9 items-center justify-center border-l border-line px-2.5 text-ink-faint no-underline transition-colors hover:text-accent-ink"
        >
          <span aria-hidden>↗</span>
        </a>
      </span>
      {open && (
        <div className="basis-full">
          <Passage
            reference={reference}
            text={text ?? ""}
            note={note}
            conversationId={conversationId}
            onClose={() => setOpen(false)}
          />
        </div>
      )}
    </>
  );
}
