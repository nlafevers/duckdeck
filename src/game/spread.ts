import type { Random } from './random';

/*
 * How the difficulty of a round's questions spreads around the player's rating (DESIGN.md §4.3,
 * D-034): a normal distribution that leans harder after good rounds and easier after bad ones.
 */

/** The standard deviation, in rating points. */
export const spread = 120;

/** How far the harder and easier sides may grow or shrink. */
const maxLean = 0.5;

/** How strongly recent results change the lean. */
const leanPerForm = 3;

/**
 * How much the spread leans to harder questions, from -0.5 to 0.5. `form` is how much better the
 * player did lately than expected, as a share of answers.
 */
export function leanFor(form: number): number {
  return Math.max(-maxLean, Math.min(maxLean, form * leanPerForm));
}

/** One value from the standard normal distribution (Box–Muller). */
function drawNormal(random: Random): number {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}

/** How much harder than the player's rating each question of a round should be. */
export function drawOffsets(count: number, form: number, random: Random): number[] {
  const values = Array.from({ length: count }, () => drawNormal(random));
  // Without a lean, the round as a whole is exactly as hard as the player's rating.
  const mean = values.reduce((sum, value) => sum + value, 0) / count;
  const lean = leanFor(form);
  return values
    .map((value) => value - mean)
    .map((value) => value * spread * (value > 0 ? 1 + lean : 1 - lean));
}
