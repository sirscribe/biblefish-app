import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { AppBar } from "@/components/AppBar";
import { Conversation } from "@/components/Conversation";
import { readAccount } from "@/lib/accounts";
import { SESSION_COOKIE_NAME } from "@/lib/session";
import type { TranscriptEntry } from "@/lib/transcript-view";

export const dynamic = "force-dynamic";

/**
 * A conversation this account already had, opened so it can continue.
 *
 * An id that is not theirs — or not a conversation — goes back to a fresh
 * Explore. The page does not say which of those it was.
 *
 * The verses are filled in by /api/conversations/[id]. This page must not
 * open the Bible database itself: see that route for why.
 */
export default async function Resume({ params }: { params: Promise<{ id: string }> }) {
  const jar = await cookies();
  const account = await readAccount(jar.get(SESSION_COOKIE_NAME)?.value);
  if (!account) redirect("/#enter");

  const { id } = await params;
  // The raw header, not a rebuilt one. Re-encoding the session cookie is a
  // good way to fail the lookup and turn a resume into a 500.
  const cookie = (await headers()).get("cookie") ?? "";
  const entries = await loadResume(id, cookie);
  if (!entries) redirect("/explore");

  return (
    <div className="flex min-h-dvh flex-col bg-page">
      <AppBar account={account} />
      <Conversation name={account.displayName} resume={{ id, entries }} />
    </div>
  );
}

async function loadResume(id: string, cookie: string): Promise<TranscriptEntry[] | null> {
  const headerList = await headers();
  const host = (headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "")
    .split(",")[0]
    ?.trim();
  if (!host) throw new Error("missing host");
  const proto = (headerList.get("x-forwarded-proto") ?? "http").split(",")[0]?.trim();

  const res = await fetch(`${proto}://${host}/api/conversations/${id}`, {
    headers: { cookie },
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`could not open conversation (${res.status})`);

  const body = (await res.json()) as { entries?: TranscriptEntry[] };
  return body.entries ?? null;
}
