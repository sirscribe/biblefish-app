import Link from "next/link";

import type { Account } from "@/lib/accounts";
import { isStaff } from "@/lib/accounts";

import { Wordmark } from "./Mark";
import { SignOut } from "./SignOut";
import { ThemeSwitch } from "./ThemeSwitch";

const link = "text-[length:var(--text-small)] text-ink-faint hover:text-ink";
const here = "text-[length:var(--text-small)] text-ink";

/**
 * The bar on Explore and on the reader's own conversation list.
 *
 * "New conversation" is a plain anchor, not a Next link. On /explore the
 * thread lives in client state, and a client-side visit to the same URL
 * leaves it on screen. A full load is what actually clears it.
 */
export function AppBar({ account, current }: { account: Account; current?: "conversations" }) {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex w-full max-w-[var(--width-reading)] flex-wrap items-center justify-between gap-x-3 gap-y-2 px-[var(--spacing-gutter)] py-3">
        <Link href="/" className="text-ink">
          <Wordmark />
        </Link>
        <div className="flex items-center gap-2 sm:gap-3">
          <a href="/explore" className={link}>
            New conversation
          </a>
          <Link
            href="/conversations"
            className={current === "conversations" ? here : link}
            aria-current={current === "conversations" ? "page" : undefined}
          >
            Conversations
          </Link>
          <ThemeSwitch />
          {isStaff(account.role) && (
            <Link href="/admin" className={link}>
              Review
            </Link>
          )}
          <SignOut className={link} />
        </div>
      </div>
    </header>
  );
}
