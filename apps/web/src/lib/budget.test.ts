import { describe, expect, it } from "vitest";

import {
  budgetFromEnv,
  DEFAULT_TOTAL_CENTS,
  DEFAULT_USER_CENTS,
  limitHit,
  limitNotice,
} from "./budget";

describe("budgetFromEnv", () => {
  it("reads both limits", () => {
    expect(
      budgetFromEnv({ DAILY_USER_BUDGET_CENTS: "250", DAILY_TOTAL_BUDGET_CENTS: "4000" }),
    ).toEqual({ userCents: 250, totalCents: 4000 });
  });

  it("falls back to the defaults when unset", () => {
    expect(budgetFromEnv({})).toEqual({
      userCents: DEFAULT_USER_CENTS,
      totalCents: DEFAULT_TOTAL_CENTS,
    });
  });

  /*
   * The important case. A misconfigured budget must not become no budget — and
   * "set but empty" is easy to do in a hosting dashboard, where deleting the
   * value and saving leaves the key behind.
   */
  it("falls back rather than unlimiting on a bad value", () => {
    for (const bad of ["", "   ", "abc", "-1", "NaN", "1e", "null"]) {
      expect(budgetFromEnv({ DAILY_USER_BUDGET_CENTS: bad }).userCents, bad).toBe(
        DEFAULT_USER_CENTS,
      );
    }
  });

  it("honours zero, which is a real instruction to stop", () => {
    expect(budgetFromEnv({ DAILY_USER_BUDGET_CENTS: "0" }).userCents).toBe(0);
  });

  it("floors a fractional value", () => {
    expect(budgetFromEnv({ DAILY_USER_BUDGET_CENTS: "99.9" }).userCents).toBe(99);
  });
});

describe("limitHit", () => {
  const budget = { userCents: 100, totalCents: 500 };

  it("allows a turn inside both limits", () => {
    expect(limitHit({ userCents: 99, totalCents: 499 }, budget)).toBeNull();
  });

  it("stops the reader at their own limit", () => {
    expect(limitHit({ userCents: 100, totalCents: 200 }, budget)).toBe("user");
  });

  it("stops everyone at the deployment limit", () => {
    expect(limitHit({ userCents: 1, totalCents: 500 }, budget)).toBe("total");
  });

  // The deployment cap means something is wrong; the per-reader cap means
  // someone is keen. Report the one that matters.
  it("reports the deployment limit when both are hit", () => {
    expect(limitHit({ userCents: 900, totalCents: 900 }, budget)).toBe("total");
  });

  it("treats a zero budget as closed", () => {
    expect(limitHit({ userCents: 0, totalCents: 0 }, { userCents: 0, totalCents: 500 })).toBe(
      "user",
    );
  });
});

describe("limitNotice", () => {
  it("never mentions money to the reader", () => {
    for (const hit of ["user", "total"] as const) {
      const text = limitNotice(hit);
      expect(text).not.toMatch(/cost|spend|money|\$|cent|budget|bill|pay/i);
      expect(text).toMatch(/saved/);
    }
  });

  it("takes the blame for the deployment-wide case", () => {
    expect(limitNotice("total")).toMatch(/Nothing you did/);
  });
});
