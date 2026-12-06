import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AppBar } from "@/components/AppBar";
import { Conversation } from "@/components/Conversation";
import { readAccount } from "@/lib/accounts";
import { SESSION_COOKIE_NAME } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Explore({
  searchParams,
}: {
  searchParams: Promise<{ password?: string }>;
}) {
  const jar = await cookies();
  const [{ password }, account] = await Promise.all([
    searchParams,
    readAccount(jar.get(SESSION_COOKIE_NAME)?.value),
  ]);
  if (!account) redirect("/#enter");

  return (
    <div className="flex min-h-dvh flex-col bg-page">
      <AppBar account={account} />
      {password === "updated" && (
        <p
          role="status"
          className="mx-auto w-full max-w-[var(--width-reading)] px-[var(--spacing-gutter)] pt-6 text-[length:var(--text-small)] text-ink"
        >
          Your password is updated.
        </p>
      )}
      <Conversation name={account.displayName} />
    </div>
  );
}
