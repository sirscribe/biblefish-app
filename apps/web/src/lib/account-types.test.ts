import { describe, expect, it } from "vitest";

import {
  accountChangeError,
  cleanDisplayName,
  normalizeEmail,
  passwordConfirmError,
  passwordError,
  roleForSignup,
} from "./account-types";

describe("signup fields", () => {
  it("normalises an email and rejects one that is not", () => {
    expect(normalizeEmail("  Ada@Example.com ")).toBe("ada@example.com");
    expect(normalizeEmail("not an email")).toBeNull();
  });

  it("keeps a display name and refuses a blank one", () => {
    expect(cleanDisplayName("  Ada   Lovelace ")).toBe("Ada Lovelace");
    expect(cleanDisplayName("   ")).toBeNull();
    expect(cleanDisplayName("a".repeat(41))).toBeNull();
  });

  it("requires eight characters", () => {
    expect(passwordError("short")).toMatch(/8/);
    expect(passwordError("long-enough")).toBeNull();
  });

  it("checks the confirmation only after the password itself is acceptable", () => {
    expect(passwordConfirmError("short", "short")).toMatch(/8/);
    expect(passwordConfirmError("long-enough", "different")).toMatch(/match/);
    expect(passwordConfirmError("long-enough", "long-enough")).toBeNull();
  });

  it("makes the configured address the admin and everyone else a reader", () => {
    expect(roleForSignup("stephen@example.com", "Stephen@Example.com")).toBe("admin");
    expect(roleForSignup("ada@example.com", "stephen@example.com")).toBe("reader");
    expect(roleForSignup("ada@example.com", undefined)).toBe("reader");
  });
});

describe("accountChangeError", () => {
  const base = {
    actorId: "admin-1",
    targetId: "reader-1",
    currentRole: "reader" as const,
    targetDisabled: false,
    activeAdmins: 1,
  };

  it("lets an admin promote someone else", () => {
    expect(accountChangeError({ ...base, nextRole: "reviewer" })).toBeNull();
    expect(accountChangeError({ ...base, nextRole: "admin" })).toBeNull();
  });

  it("refuses to let an admin change their own role or turn themselves off", () => {
    expect(
      accountChangeError({
        ...base,
        targetId: "admin-1",
        currentRole: "admin",
        nextRole: "reader",
      }),
    ).toMatch(/own access/);
    expect(
      accountChangeError({
        ...base,
        targetId: "admin-1",
        currentRole: "admin",
        disabled: true,
      }),
    ).toMatch(/own access/);
  });

  it("keeps the last admin", () => {
    expect(
      accountChangeError({
        ...base,
        actorId: "admin-2",
        targetId: "admin-1",
        currentRole: "admin",
        nextRole: "reviewer",
        activeAdmins: 1,
      }),
    ).toMatch(/at least one admin/);
    expect(
      accountChangeError({
        ...base,
        actorId: "admin-2",
        targetId: "admin-1",
        currentRole: "admin",
        disabled: true,
        activeAdmins: 2,
      }),
    ).toBeNull();
  });
});
