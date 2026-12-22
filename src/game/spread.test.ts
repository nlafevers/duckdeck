import { describe, expect, it } from 'vitest';
import { seededRandom } from './random';
import { drawOffsets, leanFor, spread } from './spread';

const seeds = Array.from({ length: 200 }, (_, seed) => seed);

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function offsetsFor(form: number): number[] {
  return seeds.flatMap((seed) => drawOffsets(20, form, seededRandom(seed)));
}

describe('drawOffsets', () => {
  it('averages to nothing in every round, whatever its length', () => {
    for (const count of [5, 10, 20]) {
      for (const seed of seeds) {
        expect(mean(drawOffsets(count, 0, seededRandom(seed)))).toBeCloseTo(0);
      }
    }
  });

  it('is spread like a normal distribution', () => {
    const offsets = offsetsFor(0);
    const within = (limit: number) =>
      offsets.filter((offset) => Math.abs(offset) < limit).length / offsets.length;
    expect(within(spread)).toBeGreaterThan(0.64);
    expect(within(spread)).toBeLessThan(0.75);
    expect(within(2 * spread)).toBeGreaterThan(0.93);
  });

  it('leans harder after good rounds, and easier after bad ones', () => {
    expect(mean(offsetsFor(0.1))).toBeGreaterThan(20);
    expect(mean(offsetsFor(-0.1))).toBeLessThan(-20);
    // Some questions stay on the other side.
    expect(offsetsFor(1).some((offset) => offset < -spread / 4)).toBe(true);
  });
});

describe('leanFor', () => {
  it('has a limit', () => {
    expect(leanFor(0)).toBe(0);
    expect(leanFor(1)).toBe(0.5);
    expect(leanFor(-1)).toBe(-0.5);
  });
});
