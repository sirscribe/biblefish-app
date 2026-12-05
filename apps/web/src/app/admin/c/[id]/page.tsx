import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { isStaff, readAccount } from "@/lib/accounts";
import { getCitationsFor, getTranscript } from "@/lib/reports";
import { SESSION_COOKIE_NAME } from "@/lib/session";
import { formatCentralTime } from "@/lib/time";

export const dynamic = "force-dynamic";

/**
 * One conversation, readable top to bottom.
 *
 * Shown the way a reader saw it, with verification state alongside — which is
 * what makes review useful rather than decorative. `content` is the text after
 * failed citations were stripped, so this is genuinely what appeared on screen.
 */
export default async function Transcript({ params }: { params: Promise<{ id: string }> }) {
  const jar = await cookies();
  const account = await readAccount(jar.get(SESSION_COOKIE_NAME)?.value);
  if (!account || !isStaff(account.role)) redirect("/");

  const { id } = await params;
  const [{ reader, lines }, citations] = await Promise.all([
    getTranscript(id),
    getCitationsFor(id),
  ]);

  if (lines.length === 0) notFound();

  return (
    <main className="min-h-dvh bg-page">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-[var(--width-reading)] items-center justify-between px-[var(--spacing-gutter)] py-3">
          <Link href="/admin" className="text-[length:var(--text-small)] text-ink-faint hover:text-accent-ink">
            ← all conversations
          </Link>
          <span className="font-semibold text-ink">{reader ?? "unknown"}</span>
        </div>
      </header>

      <div className="mx-auto flex max-w-[var(--width-reading)] flex-col gap-6 px-[var(--spacing-gutter)] py-8">
        {lines.map((line, i) => {
          const cites = citations.get(line.created_at) ?? [];
          return (
            <article key={i}>
              <div className="mb-1 flex items-baseline gap-2 text-[length:var(--text-micro)] text-ink-faint">
                <span className="font-semibold uppercase tracking-wide">{line.role}</span>
                <time dateTime={line.created_at}>{formatCentralTime(line.created_at)}</time>
                {line.verified === false && (
                  <span className="font-semibold text-[color:var(--color-alert)]">
                    citation failed — reader saw the stripped version
                  </span>
                )}
              </div>

              <div
                className={`whitespace-pre-wrap rounded-[var(--radius-card)] px-4 py-3 ${
                  line.role === "reader"
                    ? "bg-surface-sunk text-ink"
                    : line.role === "crisis"
                      ? "border border-[color:var(--color-alert)] bg-[color:var(--color-alert-wash)] text-ink"
                      : "voice border border-line bg-surface text-ink"
                }`}
              >
                {line.content}
              </div>

              {cites.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {cites.map((c, j) => (
                    <span
                      key={j}
                      className={`rounded-[var(--radius-chip)] border px-2 py-0.5 text-[length:var(--text-micro)] ${
                        c.status === "misquoted" || c.status === "unresolvable"
                          ? "border-[color:var(--color-alert)] text-[color:var(--color-alert)]"
                          : "border-line text-ink-faint"
                      }`}
                    >
                      {c.reference ?? "—"} · {c.status}
                    </span>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </main>
  );
}
