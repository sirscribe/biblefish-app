import Link from "next/link";
import { FishMark } from "@/components/Mark";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { People } from "@/components/People";
import { CrisisQueue, FailedCitationQueue } from "@/components/ReviewQueue";
import { isStaff, listPeople, readAccount } from "@/lib/accounts";
import { getOverview } from "@/lib/reports";
import { SESSION_COOKIE_NAME } from "@/lib/session";
import { formatCentralTime } from "@/lib/time";

export const dynamic = "force-dynamic";

/**
 * Reader-facing wording is deliberately different from the stored key: readers
 * see "Lectured instead of asking", review sees the same thing shortened. Keep
 * both in step with the check constraint in 0003_flags.sql.
 */
const REASON_LABELS: Record<string, string> = {
  inaccurate: "Got it wrong",
  lecturing: "Lectured",
  insensitive: "Felt wrong",
  other: "Something else",
};

/** Long enough to judge a turn, short enough to scan a list of them. */
function clip(text: string, max = 280): string {
  return text.length <= max ? text : `${text.slice(0, max).trimEnd()}…`;
}

/**
 * Transcript review.
 *
 * Ordered by what actually needs attention rather than by what is easiest to
 * render: failed citations first, then crises, then conversations, then cost.
 * A page that opens on a pretty chart and buries the misquote is the wrong
 * page — GUARDRAILS §6 exists because someone has to read what the guide said.
 */
export default async function Admin() {
  const jar = await cookies();
  const account = await readAccount(jar.get(SESSION_COOKIE_NAME)?.value);
  if (!account || !isStaff(account.role)) redirect("/");

  const [data, people] = await Promise.all([getOverview(), listPeople()]);

  if (!data.configured) {
    return (
      <Shell>
        <Panel tone="alert" title="Not capturing anything">
          Supabase is not configured on this deployment, so no conversations are being saved. Set{" "}
          <code>SUPABASE_URL</code> and <code>SUPABASE_SECRET_KEY</code>. Neither wants a
          <code>NEXT_PUBLIC_</code> prefix — the browser never talks to Supabase.
        </Panel>
      </Shell>
    );
  }

  const totalCost = data.usage.reduce((sum, u) => sum + Number(u.cost_usd), 0);
  const totalTurns = data.usage.reduce((sum, u) => sum + u.turns, 0);

  return (
    <Shell>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat label="Conversations" value={data.conversations.length} />
        <Stat label="Turns" value={totalTurns} />
        <Stat
          label="Verses opened"
          value={data.verseOpens}
          hint="the north-star metric"
        />
        <Stat label="Flagged" value={data.flags.length} hint="readers telling us" />
        <Stat label="Spend" value={`$${totalCost.toFixed(2)}`} />
      </div>

      <NeedsLook failed={data.failed.length} crises={data.crises.length} />

      {people === null ? (
        <Panel tone="alert" title="Accounts are not ready">
          Run <code>supabase/migrations/0004_accounts.sql</code> in the Supabase SQL editor. Until
          that table exists, there is no one to list.
        </Panel>
      ) : (
        <Section title="People" count={people.length}>
          <People people={people} canManage={account.role === "admin"} selfId={account.id} />
        </Section>
      )}

      {/* Open count only. A reviewed row leaves this list; it is not deleted. */}
      <Section id="failed-citations" title="Failed citations" count={data.failed.length} tone="alert">
        <FailedCitationQueue
          open={data.failed}
          archived={data.failedArchived}
          archiveReady={data.failedArchiveReady}
        />
      </Section>

      <Section id="crisis-events" title="Crisis events" count={data.crises.length} tone="caution">
        <CrisisQueue
          open={data.crises}
          archived={data.crisesArchived}
          archiveReady={data.crisisArchiveReady}
        />
      </Section>

      {/*
        * Reader-reported, so this is the only section here that is not us
        * inspecting ourselves. Ordered after crises because those are urgent and
        * before conversations because a flag says which conversation to read.
        *
        * Each flag carries the exchange with it. A reason on its own — "lectured
        * instead of asking" — is unactionable; the same reason next to the
        * question that prompted it usually explains itself in one read.
        */}
      <Section title="Flagged turns" count={data.flags.length}>
        {data.flags.length === 0 ? (
          <Quiet>
            Nothing flagged. Worth remembering that no flags can also mean nobody found the button.
          </Quiet>
        ) : (
          <>
            <div className="mb-3 flex flex-wrap gap-2">
              {Object.entries(
                data.flags.reduce<Record<string, number>>((acc, f) => {
                  acc[f.reason] = (acc[f.reason] ?? 0) + 1;
                  return acc;
                }, {}),
              )
                .sort((a, b) => b[1] - a[1])
                .map(([reason, n]) => (
                  <span
                    key={reason}
                    className="rounded-[var(--radius-chip)] border border-line bg-surface-sunk px-2.5 py-1 text-[length:var(--text-small)] text-ink"
                  >
                    {REASON_LABELS[reason] ?? reason} · {n}
                  </span>
                ))}
            </div>

            <ul className="flex flex-col gap-2">
              {data.flags.map((f) => (
                <li
                  key={f.id}
                  className="rounded-[var(--radius-card)] border border-line bg-surface p-3"
                >
                  <div className="flex flex-wrap items-baseline gap-x-3 text-[length:var(--text-small)]">
                    <span className="font-semibold text-[color:var(--color-caution)]">
                      {REASON_LABELS[f.reason] ?? f.reason}
                    </span>
                    <span className="text-ink-faint">{f.reader_name ?? "unknown"}</span>
                    <When at={f.created_at} />
                    {f.guide_verified === false && (
                      <span className="text-[color:var(--color-alert)]">unverified citation</span>
                    )}
                  </div>

                  {f.note && (
                    <p className="mt-2 border-l-2 border-[color:var(--color-caution)] pl-3 text-[length:var(--text-small)] text-ink">
                      {f.note}
                    </p>
                  )}

                  {f.guide_said === null ? (
                    <p className="mt-2 text-[length:var(--text-small)] text-ink-soft">
                      The flagged turn was not saved, so only the flag itself survives.
                    </p>
                  ) : (
                    <div className="mt-2 flex flex-col gap-1 text-[length:var(--text-small)]">
                      {f.reader_said && (
                        <p className="text-ink-soft">
                          <span className="text-ink-faint">asked · </span>
                          {clip(f.reader_said)}
                        </p>
                      )}
                      <p className="text-ink">
                        <span className="text-ink-faint">guide · </span>
                        {clip(f.guide_said)}
                      </p>
                    </div>
                  )}

                  {f.conversation_id && (
                    <Link
                      href={`/admin/c/${f.conversation_id}`}
                      className="mt-2 inline-block text-[length:var(--text-micro)] text-accent-ink underline underline-offset-2"
                    >
                      open conversation
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </Section>

      <Section title="Conversations" count={data.conversations.length}>
        {data.conversations.length === 0 ? (
          <Quiet>Nobody has used it yet.</Quiet>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
            {data.conversations.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/admin/c/${c.id}`}
                  className="flex items-baseline justify-between gap-3 px-4 py-3 transition-colors hover:bg-surface-sunk"
                >
                  <span className="min-w-0">
                    <span className="font-semibold text-ink">{c.reader_name}</span>
                    <span className="ml-3 text-[length:var(--text-small)] text-ink-faint">
                      {c.turns} {c.turns === 1 ? "message" : "messages"}
                    </span>
                    {c.unverified > 0 && (
                      <span className="ml-3 text-[length:var(--text-small)] font-semibold text-[color:var(--color-alert)]">
                        {c.unverified} unverified
                      </span>
                    )}
                  </span>
                  <When at={c.last_at} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Spend by day" count={data.usage.length}>
        {data.usage.length === 0 ? (
          <Quiet>No usage recorded.</Quiet>
        ) : (
          <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface">
            <table className="w-full text-left text-[length:var(--text-small)]">
              <thead className="border-b border-line text-ink-faint">
                <tr>
                  <Th>Day</Th>
                  <Th>Reader</Th>
                  <Th right>Turns</Th>
                  <Th right>Out</Th>
                  <Th right>Cached in</Th>
                  <Th right>Cost</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.usage.map((u, i) => (
                  <tr key={i}>
                    <Td>{u.day}</Td>
                    <Td>{u.reader_name}</Td>
                    <Td right>{u.turns}</Td>
                    <Td right>{u.output_tokens.toLocaleString()}</Td>
                    <Td right>{u.cache_read_tokens.toLocaleString()}</Td>
                    <Td right>${Number(u.cost_usd).toFixed(4)}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </Shell>
  );
}

// ---------------------------------------------------------------- pieces

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-page">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-[var(--spacing-gutter)] py-3">
          <span className="inline-flex items-center gap-2 text-ink">
            <FishMark />
            <span className="text-[length:var(--text-small)] font-medium">Admin</span>
          </span>
          <div className="flex items-center gap-2">
            <ThemeSwitch />
            <Link
              href="/explore"
              className="text-[length:var(--text-small)] text-ink-faint hover:text-accent-ink"
            >
              back to the app
            </Link>
          </div>
        </div>
      </header>
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-[var(--spacing-gutter)] py-8">
        {children}
      </div>
    </main>
  );
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3">
      <div className="text-[length:var(--text-title)] font-semibold tabular-nums text-ink">{value}</div>
      <div className="text-[length:var(--text-small)] text-ink-soft">{label}</div>
      {hint && <div className="text-[length:var(--text-micro)] text-ink-faint">{hint}</div>}
    </div>
  );
}

function Section({
  title,
  count,
  tone,
  id,
  children,
}: {
  title: string;
  count: number;
  tone?: "alert" | "caution";
  id?: string;
  children: React.ReactNode;
}) {
  const countClass =
    count > 0 && tone === "alert"
      ? "font-semibold text-[color:var(--color-alert)]"
      : count > 0 && tone === "caution"
        ? "font-semibold text-[color:var(--color-caution)]"
        : "font-normal text-ink-faint";
  return (
    <section id={id} className={id ? "scroll-mt-6" : undefined}>
      <h2 className="mb-3 flex items-baseline gap-2 text-[length:var(--text-body)] font-semibold text-ink">
        {title}
        <span className={`text-[length:var(--text-small)] ${countClass}`}>{count}</span>
      </h2>
      {children}
    </section>
  );
}

function NeedsLook({ failed, crises }: { failed: number; crises: number }) {
  if (failed === 0 && crises === 0) return null;
  const onlyCrises = failed === 0;
  return (
    <p
      className={`rounded-[var(--radius-card)] border px-4 py-3 text-[length:var(--text-small)] ${
        onlyCrises
          ? "border-[color:var(--color-caution)] bg-[color:var(--color-caution-wash)]"
          : "border-[color:var(--color-alert)] bg-[color:var(--color-alert-wash)]"
      }`}
    >
      <span
        className={`font-semibold ${
          onlyCrises ? "text-[color:var(--color-caution)]" : "text-[color:var(--color-alert)]"
        }`}
      >
        Needs a look.
      </span>{" "}
      {failed > 0 && (
        <a href="#failed-citations" className="text-ink underline underline-offset-2">
          {failed} failed {failed === 1 ? "citation" : "citations"}
        </a>
      )}
      {failed > 0 && crises > 0 && <span className="text-ink-soft"> · </span>}
      {crises > 0 && (
        <a href="#crisis-events" className="text-ink underline underline-offset-2">
          {crises} crisis {crises === 1 ? "event" : "events"}
        </a>
      )}
    </p>
  );
}

function Panel({
  tone,
  title,
  children,
}: {
  tone: "alert";
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-[var(--radius-card)] border p-4 ${
        tone === "alert"
          ? "border-[color:var(--color-alert)] bg-[color:var(--color-alert-wash)]"
          : "border-line bg-surface"
      }`}
    >
      <h2 className="font-semibold text-ink">{title}</h2>
      <p className="mt-1 text-[length:var(--text-small)] text-ink-soft">{children}</p>
    </div>
  );
}

function Quiet({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3 text-[length:var(--text-small)] text-ink-soft">
      {children}
    </p>
  );
}

function When({ at }: { at: string }) {
  return (
    <time dateTime={at} className="ml-auto shrink-0 text-[length:var(--text-micro)] text-ink-faint">
      {formatCentralTime(at)}
    </time>
  );
}

function Th({ children, right }: { children: React.ReactNode; right?: boolean }) {
  return <th className={`px-3 py-2 font-medium ${right ? "text-right" : ""}`}>{children}</th>;
}

function Td({ children, right }: { children: React.ReactNode; right?: boolean }) {
  return <td className={`px-3 py-2 text-ink ${right ? "text-right tabular-nums" : ""}`}>{children}</td>;
}
