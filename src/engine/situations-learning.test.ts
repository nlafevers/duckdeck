import { describe, expect, it } from 'vitest';
import { changeSkill, practiceDaily, settleSkill } from './scenarios';

/*
 * Situations from DESIGN.md §4.8 that are about one player's rounds. A change to the engine must
 * keep passing them. `npm run engine:report` prints the numbers.
 */

const timeout = 60_000;

describe('an average player', () => {
  const result = practiceDaily('average', 16);

  it('gets 76% to 84% right after the first 10 rounds', () => {
    expect(result.settled).toBeGreaterThan(0.76);
    expect(result.settled).toBeLessThan(0.84);
  });

  it('is near the target from the start', () => {
    expect(result.right[0]).toBeGreaterThan(0.74);
    expect(result.right[0]).toBeLessThan(0.88);
  });

  it('is near the target again within two rounds after ten months away', () => {
    expect(result.afterBreak[0]).toBeGreaterThan(0.7);
    expect(result.afterBreak[1]).toBeGreaterThan(0.72);
  });

  it('still knows most birds when they come back for review', () => {
    expect(result.reviewsRight).toBeGreaterThan(0.7);
  });
});

describe('a beginner', () => {
  const result = practiceDaily('beginner', 12);

  it('gets rounds that are easy enough, and does not outgrow learning mode soon', () => {
    expect(result.right[0]).toBeGreaterThan(0.68);
    expect(result.settled).toBeGreaterThan(0.76);
    expect(result.settled).toBeLessThan(0.84);
    expect(result.outgrown).toBe(0);
  });
});

describe('an expert', () => {
  const result = practiceDaily('expert', 10);

  it('is told that learning mode has little left to teach', () => {
    expect(result.outgrown).toBeGreaterThan(0.6);
  });

  it('earns more points per round than an average player at first', () => {
    expect(result.points[0]).toBeGreaterThan(practiceDaily('average', 6).points[0]);
  });
});

describe('someone who guesses every answer', () => {
  const result = practiceDaily('guesser', 16);

  it('keeps a low skill', () => {
    // Their real skill, that of an average player, does not show in their answers.
    expect(result.skillError).toBeLessThan(-5);
    expect(result.outgrown).toBe(0);
  });

  it('earns no more points than by saying "I don\'t know"', () => {
    expect(result.points[1]).toBeLessThan(result.pointsForUnknown * 1.05);
  });
});

it(
  "settles a new player's skill within a few rounds",
  () => {
    const errors = settleSkill(40);
    const errorAfter = (count: number) =>
      errors.find(({ answers }) => answers === count)?.error ?? Infinity;
    // The estimate starts about 2.5 steps off, because nothing is known about these players.
    expect(errorAfter(30)).toBeLessThan(1.4);
    expect(errorAfter(100)).toBeLessThan(1);
  },
  timeout,
);

it(
  'follows a sudden change of skill within a few rounds',
  () => {
    const worse = changeSkill(-1, 30);
    expect(worse.firstTwo).toBeLessThan(0.78);
    expect(worse.sixthToTenth).toBeGreaterThan(0.76);
    const better = changeSkill(1, 30);
    expect(better.sixthToTenth).toBeLessThan(0.87);
  },
  timeout,
);
