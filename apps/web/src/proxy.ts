import { NextResponse, type NextRequest } from "next/server";

import { readAccount, isStaff } from "@/lib/accounts";
import { SESSION_COOKIE_NAME } from "@/lib/session";

/**
 * Keeps /explore, a reader's own conversations, the chat API, and review
 * behind an account.
 *
 * Named `proxy` in a file called proxy.ts: Next 16 deprecated the middleware
 * convention in favour of this one.
 *
 * The landing page stays public. A reader who is signed in can still open it;
 * review pages require a reviewer or an admin, checked again on the page.
 *
 * /forgot-password, /reset-password, and their API routes stay off the matcher
 * on purpose. A reader who is signed out has to be able to open them, and the
 * access code is checked at signup, not on these routes.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const account = await readAccount(request.cookies.get(SESSION_COOKIE_NAME)?.value);

  if (pathname.startsWith("/admin")) {
    if (account && isStaff(account.role)) return NextResponse.next();
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "not signed in" }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    url.hash = "enter";
    return NextResponse.redirect(url);
  }

  if (account) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "not signed in" }, { status: 401 });
  }

  const url = request.nextUrl.clone();
  url.pathname = "/";
  url.search = "";
  url.hash = "enter";
  return NextResponse.redirect(url);
}

export const config = {
  // Bare "/explore" is not matched by "/explore/:path*", so both are listed.
  matcher: [
    "/explore",
    "/explore/:path*",
    "/conversations",
    "/api/chat",
    "/api/chat/:path*",
    "/api/conversations/:path*",
    "/admin",
    "/admin/:path*",
  ],
};
