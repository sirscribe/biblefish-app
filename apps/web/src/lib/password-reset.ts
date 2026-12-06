/**
 * Pure rules for the password-reset pages (ADR-027).
 *
 * The copy and the link classification live here so a test can hold them
 * without rendering, and so the two pages cannot drift apart.
 */

/** Shown after every request. It must not reveal whether the address exists. */
export const RESET_LINK_SENT = "If that email has an account, a reset link is on its way.";

export function resetRedirectTo(origin: string): string {
  const base = origin.endsWith("/") ? origin.slice(0, -1) : origin;
  return `${base}/reset-password`;
}

/** Reject before any network call. A recovery access token is a JWT, not an essay. */
export function recoveryAccessTokenError(accessToken: string): string | null {
  if (!accessToken || accessToken.length > 10_000) return "That reset link is no longer valid.";
  return null;
}

/**
 * Where a reset email may send the reader.
 *
 * The origin has to be the host that received the request. Trusting a posted
 * URL, or a cross-site Origin, would let someone else collect the recovery
 * session. http is only for localhost.
 */
export function resetRedirectFrom(origin: string | null, host: string | null): string | null {
  if (!origin || !host) return null;
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return null;
  }
  if (url.host !== host) return null;
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol === "http:" && !local) return null;
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  return resetRedirectTo(url.origin);
}

/** Supabase's own wording is not for the page. It can name the address. */
export function passwordUpdateError(message: string): string {
  if (/different from the old|should be different/i.test(message)) {
    return "Choose a password you haven't used here before.";
  }
  if (/at least|weak|short|pwned/i.test(message)) return "Use at least 8 characters.";
  if (/session|expired|invalid|jwt/i.test(message)) {
    return "That reset link is no longer valid.";
  }
  return "Couldn't update that password. Request a new link and try again.";
}

export type RecoveryLinkKind = "pkce" | "implicit" | "error" | "none";

/**
 * What a recovery redirect actually carried.
 *
 * PKCE comes back as `?code=`. The implicit flow (what this app uses) comes
 * back as a hash with `type=recovery`. An expired or reused link comes back
 * with `error` instead of a session. Anything else is someone opening the
 * page directly.
 */
export function recoveryLinkKind(href: string): RecoveryLinkKind {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return "none";
  }

  const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
  if (url.searchParams.get("error") || hash.get("error") || hash.get("error_code")) {
    return "error";
  }
  if (url.searchParams.get("code")) return "pkce";
  if (hash.get("type") === "recovery") return "implicit";
  return "none";
}
