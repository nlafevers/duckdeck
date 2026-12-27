/* Days of the daily challenge, as text such as "2026-12-28". */

const hour = 60 * 60 * 1000;
const day = 24 * hour;

/** The day on the player's own clock. */
export function toLocalDate(now: Date): string {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * day).toISOString().slice(0, 10);
}

/** The Monday of a day's week. */
export function mondayOf(date: string): string {
  const weekday = new Date(date).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}

/**
 * Whether it is this day somewhere on Earth, or was up to two hours ago, so that nobody loses a
 * round that they finish after midnight.
 */
export function isToday(date: string, now: Date): boolean {
  const dateAt = (hours: number) => new Date(now.getTime() + hours * hour).toISOString();
  return date >= dateAt(-14).slice(0, 10) && date <= dateAt(14).slice(0, 10);
}
