import { listPoints, type Attempt } from '../game/attempt';
import { sumPoints } from '../game/question';

/* Points and streaks (DESIGN.md §2.5, D-035, D-040), worked out from the answer log. */

/**
 * The points that were saved with each answer. Answers from before DD-1.15 have none, because XP
 * followed other rules (D-048).
 */
export function totalPoints(attempts: readonly Attempt[]): number {
  return sumPoints(attempts.flatMap(listPoints));
}

/** A streak survives one missed day at a time. */
const longestGap = 2;

/** Numbers days in the device's time zone, so that consecutive days differ by one. */
function dayNumber(time: Date): number {
  return Date.UTC(time.getFullYear(), time.getMonth(), time.getDate()) / (24 * 60 * 60 * 1000);
}

/** The days of the current streak, latest first. Playing in any mode counts (D-057). */
function listStreakDays(attempts: readonly Attempt[], now: Date): number[] {
  const days = new Set(attempts.map(({ answeredAt }) => dayNumber(new Date(answeredAt))));
  const streak: number[] = [];
  for (const day of [...days].sort((a, b) => b - a)) {
    if ((streak.at(-1) ?? dayNumber(now)) - day > longestGap) break;
    streak.push(day);
  }
  return streak;
}

/** How many days the player has played without missing two days in a row. */
export function practiceStreak(attempts: readonly Attempt[], now: Date): number {
  return listStreakDays(attempts, now).length;
}

/** The answers from the days of the current streak. */
export function listStreakAnswers(attempts: readonly Attempt[], now: Date): Attempt[] {
  const firstDay = listStreakDays(attempts, now).at(-1) ?? Infinity;
  return attempts.filter(({ answeredAt }) => dayNumber(new Date(answeredAt)) >= firstDay);
}
