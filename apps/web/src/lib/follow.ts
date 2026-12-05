/**
 * Whether to keep the newest text in view.
 *
 * A conversation that always scrolls to the bottom fights anyone trying to
 * re-read. The guide streams, every chunk grows the page, and each one yanked
 * the reader back down — worst on long replies, which are exactly the ones
 * worth scrolling back through.
 *
 * So: follow by default, stop the moment the reader scrolls up, resume when
 * they come back to the bottom.
 *
 * Kept as a pure function rather than inlined into the component because the
 * interesting part is the decision, not the plumbing, and the decision is the
 * part that is easy to get subtly wrong. No DOM here, so it is testable without
 * a browser.
 */

/** How close to the bottom still counts as following along. */
export const FOLLOW_SLACK_PX = 96;

/**
 * Smooth scrolling reports fractional offsets, so an exact comparison sees
 * upward movement that never happened.
 */
const UP_TOLERANCE_PX = 4;

export interface ScrollState {
  /** Current vertical scroll offset. */
  readonly y: number;
  /** Pixels of content below the fold. Zero means fully scrolled down. */
  readonly fromBottom: number;
}

/**
 * The next follow state, given the previous one and where the page has moved.
 *
 * The asymmetry is the whole trick. We never need to ask whether a scroll came
 * from the reader or from our own `scrollIntoView`, because **our scrolls only
 * ever move down the page** — new content is appended and we chase it. Upward
 * movement is therefore always the reader, whatever caused it: wheel, trackpad,
 * touch, Page Up, or dragging the scrollbar. Trying to tag programmatic scrolls
 * instead means racing a smooth-scroll animation, which is where this normally
 * goes wrong.
 */
export function nextFollowing(
  following: boolean,
  previousY: number,
  now: ScrollState,
  slack: number = FOLLOW_SLACK_PX,
): boolean {
  // Back at the bottom: resume, even if this same move was upward.
  if (now.fromBottom <= slack) return true;
  if (now.y < previousY - UP_TOLERANCE_PX) return false;
  return following;
}
