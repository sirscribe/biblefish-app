/**
 * Central time for admin review.
 *
 * These stamps render on the server, and a bare `toLocaleString()` follows that
 * process clock — UTC on the deployment, which put every review time several
 * hours off the clock the conversation actually happened on. Review is anchored
 * to America/Chicago: CST through the winter, CDT while daylight time is in
 * effect. The abbreviation is part of the string so the anchor stays visible.
 */
export const CENTRAL_TIME_ZONE = "America/Chicago";

const centralTime = new Intl.DateTimeFormat("en-US", {
  timeZone: CENTRAL_TIME_ZONE,
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});

const chicagoDateParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: CENTRAL_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function formatCentralTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return centralTime.format(date);
}

/** YYYY-MM-DD for America/Chicago. */
export function chicagoDateKey(now = new Date()): string {
  return chicagoDateParts.format(now);
}

/** Add calendar days to a YYYY-MM-DD key (UTC arithmetic on the date parts). */
export function addDateKeyDays(dateKey: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return dateKey;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return next.toISOString().slice(0, 10);
}

/**
 * UTC instant for midnight on a Chicago calendar day.
 * Tries CST then CDT so the local date matches the key.
 */
export function chicagoMidnightUtc(dateKey: string): string {
  for (const offset of ["-06:00", "-05:00"] as const) {
    const candidate = new Date(`${dateKey}T00:00:00${offset}`);
    if (Number.isNaN(candidate.getTime())) continue;
    if (chicagoDateKey(candidate) === dateKey) return candidate.toISOString();
  }
  return new Date(`${dateKey}T06:00:00.000Z`).toISOString();
}
