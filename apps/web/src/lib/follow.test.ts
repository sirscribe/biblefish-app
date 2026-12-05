import { describe, expect, it } from "vitest";

import { FOLLOW_SLACK_PX, nextFollowing } from "./follow";

/** Well clear of the bottom, so the slack rule does not mask the one under test. */
const DEEP = FOLLOW_SLACK_PX + 500;

describe("nextFollowing", () => {
  it("keeps following while the page moves down", () => {
    // What streaming looks like: content appended, our own scroll chasing it.
    expect(nextFollowing(true, 1000, { y: 1200, fromBottom: DEEP })).toBe(true);
  });

  it("stops following when the reader scrolls up", () => {
    expect(nextFollowing(true, 2000, { y: 1400, fromBottom: DEEP })).toBe(false);
  });

  it("stays stopped while the reader reads", () => {
    expect(nextFollowing(false, 1400, { y: 1400, fromBottom: DEEP })).toBe(false);
  });

  // The streamed reply keeps growing underneath them. That must not drag them
  // back down just because the distance to the bottom increased.
  it("stays stopped as new content arrives below", () => {
    expect(nextFollowing(false, 1400, { y: 1400, fromBottom: DEEP * 2 })).toBe(false);
  });

  it("resumes when the reader returns to the bottom", () => {
    expect(nextFollowing(false, 1400, { y: 3000, fromBottom: 0 })).toBe(true);
    expect(nextFollowing(false, 1400, { y: 3000, fromBottom: FOLLOW_SLACK_PX })).toBe(true);
  });

  it("resumes on an upward nudge that lands inside the slack", () => {
    // Scrolling up a little while already near the bottom is not a request to
    // stop following — they are still watching the newest text.
    expect(nextFollowing(true, 3000, { y: 2980, fromBottom: FOLLOW_SLACK_PX - 1 })).toBe(true);
  });

  it("ignores sub-pixel jitter from smooth scrolling", () => {
    expect(nextFollowing(true, 1000.6, { y: 1000, fromBottom: DEEP })).toBe(true);
    expect(nextFollowing(true, 1003, { y: 1000, fromBottom: DEEP })).toBe(true);
    // Beyond the tolerance it is a real upward scroll.
    expect(nextFollowing(true, 1010, { y: 1000, fromBottom: DEEP })).toBe(false);
  });

  it("honours a caller-supplied slack", () => {
    expect(nextFollowing(false, 0, { y: 500, fromBottom: 300 }, 400)).toBe(true);
    expect(nextFollowing(false, 0, { y: 500, fromBottom: 500 }, 400)).toBe(false);
  });
});
