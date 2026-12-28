/** Returns a number from 0 up to but not including 1, like `Math.random`. */
export type Random = () => number;

/** Returns a shuffled copy (Fisher–Yates). */
export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const result = [...items];
  for (let last = result.length - 1; last > 0; last--) {
    const pick = Math.floor(random() * (last + 1));
    [result[last], result[pick]] = [result[pick] as T, result[last] as T];
  }
  return result;
}

/** Picks one item, each in proportion to its weight. Returns undefined when there are none. */
export function pickWeighted<T extends { weight: number }>(
  items: readonly T[],
  random: Random,
): T | undefined {
  const total = items.reduce((sum, { weight }) => sum + weight, 0);
  let position = random() * total;
  return items.find(({ weight }) => (position -= weight) < 0) ?? items.at(-1);
}

/** One value from the standard normal distribution (Box–Muller). */
export function drawNormal(random: Random): number {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}

/** A small repeatable random number generator (mulberry32), so failures can be reproduced. */
export function seededRandom(seed: number): Random {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** Always the same for a text, such as the ID of a card, so that the site build is repeatable. */
export function randomFor(text: string): Random {
  return seededRandom(
    Array.from(text).reduce((sum, letter) => Math.imul(sum, 31) + letter.charCodeAt(0), 7),
  );
}
