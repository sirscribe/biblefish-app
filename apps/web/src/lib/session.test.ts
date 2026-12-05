import { afterEach, describe, expect, it } from "vitest";

import { accessCodeMatches, createSessionCookie, openSession } from "./session";

const ORIGINAL = process.env.SESSION_SECRET;
const ORIGINAL_CODE = process.env.ACCESS_CODE;

afterEach(() => {
  if (ORIGINAL === undefined) delete process.env.SESSION_SECRET;
  else process.env.SESSION_SECRET = ORIGINAL;
  if (ORIGINAL_CODE === undefined) delete process.env.ACCESS_CODE;
  else process.env.ACCESS_CODE = ORIGINAL_CODE;
});

describe("session cookie", () => {
  it("round-trips an account id and session version", async () => {
    process.env.SESSION_SECRET = "test-secret-at-least-16";
    const cookie = await createSessionCookie("user-1", 4);
    expect(await openSession(cookie.value)).toEqual({ userId: "user-1", sessionVersion: 4 });
  });

  it("rejects a tampered cookie and the old name-only shape", async () => {
    process.env.SESSION_SECRET = "test-secret-at-least-16";
    const cookie = await createSessionCookie("user-1", 1);
    expect(await openSession(`${cookie.value}x`)).toBeNull();
    expect(await openSession(undefined)).toBeNull();

    // Signed correctly, but it is the pre-account cookie: a name, no user id.
    const encoded = Buffer.from(JSON.stringify({ name: "Ada", issuedAt: Date.now() })).toString(
      "base64url",
    );
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode("test-secret-at-least-16"),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const mac = Buffer.from(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(encoded))).toString(
      "base64url",
    );
    expect(await openSession(`${encoded}.${mac}`)).toBeNull();
  });
});

describe("accessCodeMatches", () => {
  it("matches the configured code and nothing else", () => {
    process.env.ACCESS_CODE = "life-group";
    expect(accessCodeMatches("life-group")).toBe(true);
    expect(accessCodeMatches("life-group ")).toBe(true);
    expect(accessCodeMatches("nope")).toBe(false);
    delete process.env.ACCESS_CODE;
    expect(accessCodeMatches("life-group")).toBe(false);
  });
});
