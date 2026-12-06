import { describe, expect, it } from "vitest";

import {
  passwordUpdateError,
  recoveryAccessTokenError,
  recoveryLinkKind,
  resetRedirectFrom,
  resetRedirectTo,
  RESET_LINK_SENT,
} from "./password-reset";

describe("password reset link", () => {
  it("sends people back to this app's reset page", () => {
    expect(resetRedirectTo("http://localhost:3000")).toBe("http://localhost:3000/reset-password");
    expect(resetRedirectTo("https://www.biblefish.org/")).toBe(
      "https://www.biblefish.org/reset-password",
    );
  });

  it("tells a PKCE redirect from an implicit one, and an expired link from both", () => {
    expect(recoveryLinkKind("http://localhost:3000/reset-password?code=abc")).toBe("pkce");
    expect(
      recoveryLinkKind(
        "http://localhost:3000/reset-password#access_token=a&refresh_token=b&type=recovery",
      ),
    ).toBe("implicit");
    expect(
      recoveryLinkKind(
        "http://localhost:3000/reset-password#error=access_denied&error_code=otp_expired",
      ),
    ).toBe("error");
    expect(recoveryLinkKind("http://localhost:3000/reset-password?error=access_denied")).toBe(
      "error",
    );
    expect(recoveryLinkKind("http://localhost:3000/reset-password")).toBe("none");
  });

  it("uses one sentence, so a missing account looks like a real one", () => {
    expect(RESET_LINK_SENT).toBe("If that email has an account, a reset link is on its way.");
  });

  it("rejects a missing or oversized recovery token before any request", () => {
    expect(recoveryAccessTokenError("")).toMatch(/no longer valid/);
    expect(recoveryAccessTokenError("x".repeat(10_001))).toMatch(/no longer valid/);
    expect(recoveryAccessTokenError("header.payload.sig")).toBeNull();
  });

  it("only redirects back to the host that was asked", () => {
    expect(resetRedirectFrom("http://localhost:3000", "localhost:3000")).toBe(
      "http://localhost:3000/reset-password",
    );
    expect(resetRedirectFrom("https://www.biblefish.org", "www.biblefish.org")).toBe(
      "https://www.biblefish.org/reset-password",
    );
    expect(resetRedirectFrom("https://evil.example", "www.biblefish.org")).toBeNull();
    expect(resetRedirectFrom("http://www.biblefish.org", "www.biblefish.org")).toBeNull();
  });

  it("does not pass a Supabase error through to the reader", () => {
    expect(passwordUpdateError("New password should be different from the old password.")).toMatch(
      /haven't used/,
    );
    expect(passwordUpdateError("Email link is invalid or has expired")).toMatch(/no longer valid/);
    expect(passwordUpdateError("something else about user@example.com")).not.toMatch(/@/);
  });
});
