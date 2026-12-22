import { easiestRating } from '../content/rating';
import type { Attempt } from './attempt';

/* XP and streaks (DESIGN.md §2.4, D-035), worked out from the answer log. */

const leastXp = 10;
const mostXp = 30;
/** Rating points above the easiest question for each extra XP, up to the most. */
const pointsPerXp = 35;
/** A miss earns a little, because the player still learns from it. */
const missXp = 2;

/** Harder questions earn more. */
export function xpFor(attempt: Attempt): number {
  if (!attempt.correct) return missXp;
  if (attempt.formatVersion === 1) return leastXp;
  const extra = Math.floor((attempt.difficulty - easiestRating) / pointsPerXp);
  return Math.max(leastXp, Math.min(mostXp, leastXp + extra));
}

export function totalXp(attempts: readonly Attempt[]): number {
  return attempts.reduce((sum, attempt) => sum + xpFor(attempt), 0);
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
