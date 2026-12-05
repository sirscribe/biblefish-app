import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { NextConfig } from "next";

/**
 * One .env.local for the whole repo.
 *
 * The CLI loads it with `node --env-file`; Next would otherwise only look in
 * apps/web. Two env files for one project is a reliable way to waste a
 * contributor's evening, so the root file is the single source and this reads
 * it. On Vercel these come from the dashboard and nothing here applies.
 */
function loadRootEnv(): void {
  try {
    const raw = readFileSync(resolve(process.cwd(), "../../.env.local"), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
      if (!m) continue;
      const [, key, value] = m;
      if (key && process.env[key] === undefined) {
        process.env[key] = value?.replace(/^["']|["']$/g, "") ?? "";
      }
    }
  } catch {
    // Absent in CI and on Vercel, which is fine.
  }
}
loadRootEnv();

const config: NextConfig = {
  // We maintain our own CLAUDE.md at the repo root; Next's generated copies
  // inside apps/web only compete with it.
  agentRules: false,
  async redirects() {
    return [
      // Old front door and old conversation URL. Temporary so a later rename
      // is not stuck in browser caches.
      { source: "/gate", destination: "/", permanent: false },
      { source: "/study", destination: "/explore", permanent: false },
      { source: "/admin/login", destination: "/", permanent: false },
    ];
  },
  // packages/* are TypeScript source, not built output.
  transpilePackages: ["@biblefish/core", "@biblefish/bible"],
  // The Bible database is opened by a computed path, so the tracer will not
  // find it unless the route is listed here. A key like "/explore/[id]" does
  // not match: the brackets are a glob character class, not a dynamic segment.
  // Reopening a conversation resolves verses in /api/conversations/[id], which
  // is covered by the wildcard below. The chat route needs its own entry.
  outputFileTracingRoot: resolve(process.cwd(), "../.."),
  outputFileTracingIncludes: {
    "/api/chat": ["../../packages/bible/data/bible.sqlite"],
    "/api/conversations/**": ["../../packages/bible/data/bible.sqlite"],
  },
};

export default config;
