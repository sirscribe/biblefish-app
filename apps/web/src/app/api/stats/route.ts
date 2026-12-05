import { timingSafeEqual } from "crypto";

import { getGlanceStats } from "@/lib/reports";

export const runtime = "nodejs";

/**
 * Machine-auth glance stats for Koda (and similar).
 *
 * Counts only — no reader names, transcripts, or flags. Auth is
 * BIBLEFISH_STATS_KEY via `x-stats-key` or `Authorization: Bearer`.
 */
function providedKey(request: Request): string {
  const header = request.headers.get("x-stats-key");
  if (header) return header.trim();
  const auth = request.headers.get("authorization");
  if (auth?.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  return "";
}

function keysMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  const expected = process.env.BIBLEFISH_STATS_KEY;
  if (!expected) {
    return Response.json({ error: "stats key not configured" }, { status: 404 });
  }
  if (!keysMatch(providedKey(request), expected)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const stats = await getGlanceStats();
  return Response.json(stats);
}
