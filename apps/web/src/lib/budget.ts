/**
 * Spend limits for the alpha.
 *
 * Opex is existential for a donor-funded project.
 *
 * ## Why there are two caps, not one
 *
 * The per-account cap is keyed to the account id (ADR-026), so a new display
 * name does not reset it. A second account still does — someone with the
 * access code can sign up again under another email. The deployment-wide cap
 * does not depend on who they are, and it is the one that protects the bill.
 * If only one of these two existed, it should be this one.
 *
 * ## Sizing
 *
 * ADR-013 puts conversation at roughly $350/month for 1,000 users — about
 * $0.35 per user per month, so twenty alpha readers should cost single-digit
 * dollars a month. Both defaults are therefore very generous relative to
 * expected use, which is the point: these exist to stop a runaway, not to ration
 * a life group. A cap that trips in normal use would teach us to raise it
 * reflexively, and then it stops being a control at all.
 */

/** Per reader, per day. Generous: ~100x an active reader's expected daily cost. */
export const DEFAULT_USER_CENTS = 100;

/**
 * Whole deployment, per day. ~20x what twenty readers should spend in a day,
 * so tripping it means something is wrong rather than something is popular.
 */
export const DEFAULT_TOTAL_CENTS = 500;

export interface Budget {
  readonly userCents: number;
  readonly totalCents: number;
}

export interface Spend {
  /** Today's spend for this reader, in cents. */
  readonly userCents: number;
  /** Today's spend across every reader, in cents. */
  readonly totalCents: number;
}

export type LimitHit = "user" | "total" | null;

/**
 * Read the limits from the environment.
 *
 * A malformed or negative value falls back to the default rather than to
 * "unlimited". Getting a budget wrong should never be the thing that removes the
 * budget, and `DAILY_USER_BUDGET_CENTS=` (set but empty, which is easy to do in
 * a dashboard) would otherwise parse as no limit at all.
 *
 * Zero is honoured, because "stop spending" is a legitimate thing to ask for.
 */
export function budgetFromEnv(env: Record<string, string | undefined> = process.env): Budget {
  return {
    userCents: positiveIntOr(env.DAILY_USER_BUDGET_CENTS, DEFAULT_USER_CENTS),
    totalCents: positiveIntOr(env.DAILY_TOTAL_BUDGET_CENTS, DEFAULT_TOTAL_CENTS),
  };
}

function positiveIntOr(raw: string | undefined, fallback: number): number {
  if (raw === undefined) return fallback;
  const trimmed = raw.trim();
  if (trimmed === "") return fallback;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.floor(n);
}

/**
 * Which limit, if any, this turn would exceed.
 *
 * Checked against spend *before* the turn, so a single turn can carry the total
 * past the line — we cannot price a reply before generating it. The overshoot is
 * one turn's worth, which is fractions of a cent, and the alternative is
 * estimating a cost we do not know yet.
 *
 * The deployment cap is reported first when both are hit, because it is the one
 * that means something is actually wrong.
 */
export function limitHit(spend: Spend, budget: Budget): LimitHit {
  if (spend.totalCents >= budget.totalCents) return "total";
  if (spend.userCents >= budget.userCents) return "user";
  return null;
}

/**
 * What the reader sees. Never mentions money.
 *
 * They did not sign up for a metered service and they are doing us a favour by
 * being here; a reader who hits a ceiling during a real conversation should not
 * be made to feel expensive. The deployment-wide case is our problem, so it says
 * so rather than implying they did something.
 */
export function limitNotice(hit: Exclude<LimitHit, null>): string {
  if (hit === "total") {
    return "Biblefish is taking a short break — we have hit today's ceiling across everyone using the alpha. Nothing you did. Your conversation is saved, and it will pick up where you left off tomorrow.";
  }
  return "That is as far as we go today — the alpha has a daily limit per person while we are small. Your conversation is saved. Come back tomorrow and carry on, or open one of the passages above in the meantime.";
}
