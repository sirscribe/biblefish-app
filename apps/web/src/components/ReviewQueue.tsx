"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { CrisisEvent, FailedCitation } from "@/lib/reports";
import type { ReviewKind } from "@/lib/review-archive";
import { formatCentralTime } from "@/lib/time";

/**
 * Open items stay on the page and keep their warning color. Archiving moves a
 * row into a collapsed list so a reviewed failure does not sit at the top of
 * admin forever. Nothing is deleted.
 */
export function FailedCitationQueue({
  open,
  archived,
  archiveReady,
}: {
  open: FailedCitation[];
  archived: FailedCitation[];
  archiveReady: boolean;
}) {
  return (
    <Queue
      kind="citation"
      open={open}
      archived={archived}
      archiveReady={archiveReady}
      empty="Nothing. Every citation shown to a reader verified against the stored text."
      loudClass="border border-[color:var(--color-alert)] bg-[color:var(--color-alert-wash)]"
      render={(item, loud) => (
        <>
          <div className="flex flex-wrap items-baseline gap-x-3 text-[length:var(--text-small)]">
            <span className={loud ? "font-semibold text-[color:var(--color-alert)]" : "font-semibold text-ink"}>
              {item.status}
            </span>
            <span className="font-mono text-ink">{item.raw}</span>
            <span className="text-ink-faint">{item.reader_name}</span>
            <Stamp at={item.created_at} />
          </div>
          {item.reason && <p className="mt-1 text-[length:var(--text-small)] text-ink-soft">{item.reason}</p>}
        </>
      )}
    />
  );
}

export function CrisisQueue({
  open,
  archived,
  archiveReady,
}: {
  open: CrisisEvent[];
  archived: CrisisEvent[];
  archiveReady: boolean;
}) {
  return (
    <Queue
      kind="crisis"
      open={open}
      archived={archived}
      archiveReady={archiveReady}
      empty="None."
      loudClass="border border-[color:var(--color-caution)] bg-[color:var(--color-caution-wash)]"
      render={(item) => (
        <>
          <div className="flex flex-wrap items-baseline gap-x-3 text-[length:var(--text-small)]">
            <span className="font-semibold text-[color:var(--color-caution)]">{item.category}</span>
            <span className="text-ink-faint">{item.reader_name}</span>
            <Stamp at={item.created_at} />
          </div>
          {/* The matched phrase is what lets the patterns be tuned against
              real language rather than guesses. See ADR-020. */}
          <p className="mt-1 font-mono text-ink">“{item.matched}”</p>
        </>
      )}
    />
  );
}

function Queue<T extends { id?: string; conversation_id: string | null }>({
  kind,
  open,
  archived,
  archiveReady,
  empty,
  loudClass,
  render,
}: {
  kind: ReviewKind;
  open: T[];
  archived: T[];
  archiveReady: boolean;
  empty: string;
  loudClass: string;
  render: (item: T, loud: boolean) => React.ReactNode;
}) {
  const { error, busy, commit } = useArchive(kind);
  const openIds = open.flatMap((item) => (item.id ? [item.id] : []));

  return (
    <div className="flex flex-col gap-2">
      {error && (
        <p
          role="alert"
          className="rounded-[var(--radius-input)] border border-[color:var(--color-alert)] bg-[color:var(--color-alert-wash)] px-3 py-2 text-[length:var(--text-small)] text-[color:var(--color-alert)]"
        >
          {error}
        </p>
      )}

      {!archiveReady && open.length > 0 && (
        <p className="text-[length:var(--text-micro)] text-ink-faint">
          Run <code>supabase/migrations/0006_review_archive.sql</code> in the SQL editor to archive
          these. Archiving hides them here; the rows stay.
        </p>
      )}

      {open.length === 0 ? (
        <p className="rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3 text-[length:var(--text-small)] text-ink-soft">
          {archived.length > 0 ? "Nothing new." : empty}
        </p>
      ) : (
        <>
          {archiveReady && openIds.length > 1 && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={busy}
                onClick={() => commit(openIds, true)}
                className="text-[length:var(--text-small)] text-accent-ink underline underline-offset-2 disabled:opacity-50"
              >
                Archive all
              </button>
            </div>
          )}
          <ul className="flex flex-col gap-2">
            {open.map((item, i) => (
              <li key={item.id ?? i} className={`rounded-[var(--radius-card)] p-3 ${loudClass}`}>
                {render(item, true)}
                <RowLinks
                  conversationId={item.conversation_id}
                  action={
                    archiveReady && item.id ? (
                      <TextButton disabled={busy} onClick={() => commit([item.id as string], true)}>
                        Archive
                      </TextButton>
                    ) : null
                  }
                />
              </li>
            ))}
          </ul>
        </>
      )}

      {archived.length > 0 && (
        <details className="text-[length:var(--text-small)]">
          <summary className="cursor-pointer text-ink-faint">Archived · {archived.length}</summary>
          <ul className="mt-2 flex flex-col gap-2">
            {archived.map((item, i) => (
              <li key={item.id ?? i} className="rounded-[var(--radius-card)] border border-line bg-surface p-3">
                {render(item, false)}
                <RowLinks
                  conversationId={item.conversation_id}
                  action={
                    item.id ? (
                      <TextButton disabled={busy} onClick={() => commit([item.id as string], false)}>
                        Restore
                      </TextButton>
                    ) : null
                  }
                />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function RowLinks({
  conversationId,
  action,
}: {
  conversationId: string | null;
  action: React.ReactNode;
}) {
  if (!conversationId && !action) return null;
  return (
    <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
      {conversationId && (
        <Link
          href={`/admin/c/${conversationId}`}
          className="text-[length:var(--text-micro)] text-accent-ink underline underline-offset-2"
        >
          open conversation
        </Link>
      )}
      {action}
    </div>
  );
}

function TextButton({
  children,
  disabled,
  onClick,
}: {
  children: React.ReactNode;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="text-[length:var(--text-micro)] text-accent-ink underline underline-offset-2 disabled:opacity-50"
    >
      {children}
    </button>
  );
}

function Stamp({ at }: { at: string }) {
  return (
    <time dateTime={at} className="ml-auto shrink-0 text-[length:var(--text-micro)] text-ink-faint">
      {formatCentralTime(at)}
    </time>
  );
}

function useArchive(kind: ReviewKind) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function commit(ids: string[], archived: boolean) {
    if (ids.length === 0 || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/archive", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, ids, archived }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "That didn't work.");
        setBusy(false);
        return;
      }
      router.refresh();
      setBusy(false);
    } catch {
      setError("Couldn't reach the server.");
      setBusy(false);
    }
  }

  return { error, busy, commit };
}
