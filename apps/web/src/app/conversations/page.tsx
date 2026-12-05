import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppBar } from "@/components/AppBar";
import { readAccount } from "@/lib/accounts";
import { listOwnedConversations } from "@/lib/reader-conversations";
import { SESSION_COOKIE_NAME } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Conversations() {
  const jar = await cookies();
  const account = await readAccount(jar.get(SESSION_COOKIE_NAME)?.value);
  if (!account) redirect("/#enter");

  const items = await listOwnedConversations(account.id);

  return (
    <div className="flex min-h-dvh flex-col bg-page">
      <AppBar account={account} current="conversations" />
      <main className="mx-auto w-full max-w-[var(--width-reading)] flex-1 px-[var(--spacing-gutter)] py-8">
        <h1 className="text-[length:var(--text-title)] font-semibold tracking-tight text-ink">
          Your conversations
        </h1>
        {items === null ? (
          <p className="voice mt-3 text-ink-soft">
            Conversations aren&rsquo;t being saved on this copy of Biblefish.
          </p>
        ) : items.length === 0 ? (
          <p className="voice mt-3 text-ink-soft">
            Nothing here yet. A conversation shows up once you send the first message.
          </p>
        ) : (
          <ul className="mt-5 divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/explore/${item.id}`}
                  className="flex items-baseline justify-between gap-4 px-4 py-3 transition-colors hover:bg-surface-sunk"
                >
                  <span className="min-w-0 truncate text-ink">{item.title}</span>
                  <time
                    dateTime={item.lastAt}
                    className="shrink-0 text-[length:var(--text-micro)] text-ink-faint"
                  >
                    {new Date(item.lastAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                  </time>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
