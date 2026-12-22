import { chanceOfKnowing, chanceOfRight } from './chance';

/** A value on the scale of steps, and how uncertain it is. */
export interface Estimate {
  value: number;
  /** The square of the typical error. */
  variance: number;
}

/** Certain estimates add up, and so do their variances. */
export function sum(estimates: readonly Estimate[]): Estimate {
  return {
    value: estimates.reduce((total, { value }) => total + value, 0),
    variance: estimates.reduce((total, { variance }) => total + variance, 0),
  };
}

/** Keeps one answer from counting as proof that something was impossible or certain. */
const smallestChance = 1e-4;

export interface Evidence {
  /** How far the right side of the answer pushes the gap up (positive) or down (negative). */
  push: number;
  /** How much the answer tells about the gap. The larger, the more certain it makes. */
  information: number;
}

/** What one answer tells about the gap between player and card. */
export function weigh(gap: number, luckyGuess: number, right: boolean): Evidence {
  const chance = Math.min(
    1 - smallestChance,
    Math.max(smallestChance, chanceOfRight(gap, luckyGuess)),
  );
  const knowing = chanceOfKnowing(gap);
  const slope = (1 - luckyGuess) * Math.LN2 * knowing * (1 - knowing);
  const spread = chance * (1 - chance);
  return {
    push: (slope * ((right ? 1 : 0) - chance)) / spread,
    information: slope ** 2 / spread,
  };
}

/**
 * Corrects one of several estimates that add up to a gap. Each takes a share of the surprise that
 * matches its own uncertainty, so the least certain one moves the most (DESIGN.md §4.5).
 */
export function correct(
  { value, variance }: Estimate,
  { push, information }: Evidence,
  /** The variance of the whole gap, which includes this estimate's own. */
  totalVariance: number,
): Estimate {
  const damping = 1 + totalVariance * information;
  return {
    value: value + (variance * push) / damping,
    variance: variance - (variance ** 2 * information) / damping,
  };
}
