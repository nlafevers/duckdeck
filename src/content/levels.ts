import { averageCard } from '../engine/first-guesses';

/*
 * How hard it is to name the species on a card, in three levels. The limits are steps above a close,
 * sharp, side view of an unmistakable drake, so that a photo keeps its level, and the number of
 * people who have to agree on it (D-067), when the zero of the scale moves (D-072).
 */

export const levels = ['easy', 'medium', 'hard'] as const;
export type Level = (typeof levels)[number];

/** Sums of tenths are not exact, and many cards lie on a limit. */
function tidy(steps: number): number {
  return Math.round(steps * 1e6) / 1e6;
}

export const mediumFrom = tidy(1.2 - averageCard);
export const hardFrom = tidy(2.7 - averageCard);

export function levelOf(steps: number): Level {
  const value = tidy(steps);
  if (value < mediumFrom) return 'easy';
  return value < hardFrom ? 'medium' : 'hard';
}
