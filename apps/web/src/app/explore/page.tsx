import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AppBar } from "@/components/AppBar";
import { Conversation } from "@/components/Conversation";
import { readAccount } from "@/lib/accounts";
import { SESSION_COOKIE_NAME } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Explore() {
  const jar = await cookies();
  const account = await readAccount(jar.get(SESSION_COOKIE_NAME)?.value);
  if (!account) redirect("/#enter");

  return (
    <div className="flex min-h-dvh flex-col bg-page">
      <AppBar account={account} />
      <Conversation name={account.displayName} />
    </div>
  );
}
