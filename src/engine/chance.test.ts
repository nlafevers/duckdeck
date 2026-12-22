import { describe, expect, it } from 'vitest';
import { chanceOfKnowing, chanceOfRight, gapForChance, luckyGuess } from './chance';

describe('chanceOfRight', () => {
  // The table in DESIGN.md §4.1.
  it.each([
    [-2, 0.2, 0.4],
    [-1, 0.33, 0.5],
    [0, 0.5, 0.63],
    [1, 0.67, 0.75],
    [2, 0.8, 0.85],
  ])('at a gap of %i is %f when typing and %f with four choices', (gap, typed, choices) => {
    expect(chanceOfRight(gap, luckyGuess(0))).toBeCloseTo(typed, 2);
    expect(Math.abs(chanceOfRight(gap, luckyGuess(4)) - choices)).toBeLessThan(0.0051);
  });

  it('cuts the odds of knowing in half with every step', () => {
    const odds = (gap: number) => chanceOfKnowing(gap) / (1 - chanceOfKnowing(gap));
    for (const gap of [-3, 0, 2.5]) expect(odds(gap - 1)).toBeCloseTo(odds(gap) / 2);
  });

  it('never falls below the lucky guess', () => {
    expect(chanceOfRight(-50, luckyGuess(3))).toBeCloseTo(1 / 3);
    expect(chanceOfRight(-50, luckyGuess(0))).toBeCloseTo(0);
  });
});

describe('gapForChance', () => {
  it('undoes chanceOfRight', () => {
    for (const choices of [0, 3, 4, 6]) {
      const guess = luckyGuess(choices);
      expect(chanceOfRight(gapForChance(0.8, guess), guess)).toBeCloseTo(0.8);
    }
  });

  it('refuses a chance that no gap gives', () => {
    expect(() => gapForChance(0.2, 0.25)).toThrow(RangeError);
    expect(() => gapForChance(1, 0)).toThrow(RangeError);
  });
});
