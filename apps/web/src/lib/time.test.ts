import { describe, expect, it } from "vitest";

import { addDateKeyDays, chicagoDateKey, chicagoMidnightUtc, formatCentralTime } from "./time";

describe("formatCentralTime", () => {
  it("renders winter instants as CST", () => {
    expect(formatCentralTime("2026-01-15T18:30:00.000Z")).toBe("Jan 15, 2026, 12:30 PM CST");
  });

  it("renders daylight-time instants as CDT", () => {
    expect(formatCentralTime("2026-10-21T17:49:00.000Z")).toBe("Oct 21, 2026, 12:49 PM CDT");
  });

  it("leaves an unparseable value untouched", () => {
    expect(formatCentralTime("not-a-time")).toBe("not-a-time");
  });
});

describe("chicago date window helpers", () => {
  it("formats a known Chicago calendar day", () => {
    expect(chicagoDateKey(new Date("2026-01-15T18:30:00.000Z"))).toBe("2026-01-15");
  });

  it("adds calendar days on the date key", () => {
    expect(addDateKeyDays("2026-01-15", -6)).toBe("2026-01-09");
  });

  it("resolves Chicago midnight that stays on the same local day", () => {
    const iso = chicagoMidnightUtc("2026-01-15");
    expect(chicagoDateKey(new Date(iso))).toBe("2026-01-15");
  });
});
