import type { Attempt } from './attempt';
import { sumPoints } from './question';

/* Points and streaks (DESIGN.md §2.5, D-035, D-040), worked out from the answer log. */

/**
 * The points that were saved with each answer. Answers from before DD-1.15 have none, because XP
 * followed other rules (D-048).
 */
export function totalPoints(attempts: readonly Attempt[]): number {
  return sumPoints(
    attempts.flatMap((attempt) => (attempt.formatVersion === 3 ? attempt.parts : [])),
  );
}

/** A streak survives one missed day at a time. */
const longestGap = 2;

/** Numbers days in the device's time zone, so that consecutive days differ by one. */
function dayNumber(time: Date): number {
  return Date.UTC(time.getFullYear(), time.getMonth(), time.getDate()) / (24 * 60 * 60 * 1000);
}

/** How many days the player has practiced without missing two days in a row. */
export function practiceStreak(attempts: readonly Attempt[], now: Date): number {
  const days = new Set(attempts.map(({ answeredAt }) => dayNumber(new Date(answeredAt))));
  let streak = 0;
  let previous = dayNumber(now);
  for (const day of [...days].sort((a, b) => b - a)) {
    if (previous - day > longestGap) break;
    streak += 1;
    previous = day;
  }
  return streak;
}
