import { SqliteBible } from "@biblefish/bible/sqlite";

import { accountFromRequest } from "@/lib/accounts";
import { loadOwnedMessages } from "@/lib/reader-conversations";
import { assembleTranscript } from "@/lib/transcript-view";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let bible: SqliteBible | null = null;
function getBible(): SqliteBible {
  bible ??= new SqliteBible();
  return bible;
}

/**
 * One conversation, reassembled for the person who owns it.
 *
 * Verse text is resolved here, in a route handler, on purpose. Turbopack
 * traces the Bible database into route handlers and not into React pages, so
 * opening SqliteBible from the page 500s on Vercel with the file missing.
 */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const account = await accountFromRequest(request);
  if (!account) return Response.json({ error: "not signed in" }, { status: 401 });

  const { id } = await ctx.params;
  const messages = await loadOwnedMessages(account.id, id);
  if (!messages) return Response.json({ error: "not found" }, { status: 404 });

  const entries = await assembleTranscript(messages, getBible());
  return Response.json({ id, entries });
}
