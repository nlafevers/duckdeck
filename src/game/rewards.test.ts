import { describe, expect, it } from 'vitest';
import { makeAttempt } from '../content/fixtures';
import { practiceStreak, totalXp, xpFor } from './rewards';

/** Answers at noon on these days of January 2026, in the device's time zone. */
function practiceOn(...days: number[]) {
  return days.map((day) => makeAttempt({ answeredAt: new Date(2026, 0, day, 12).toISOString() }));
}

describe('XP', () => {
  it('rewards right answers more when the question is harder, and misses a little', () => {
    const rightAt = (difficulty: number) => xpFor(makeAttempt({ difficulty }));
    expect([700, 800, 1150, 1500, 1900].map(rightAt)).toEqual([10, 10, 20, 30, 30]);
    expect(xpFor(makeAttempt({ correct: false, difficulty: 1500 }))).toBe(2);
    expect(totalXp([makeAttempt({ correct: true }), makeAttempt({ correct: false })])).toBe(12);
  });
});

describe('practiceStreak', () => {
  const evening = new Date(2026, 0, 10, 23, 30);

  it('counts days of practice, however many answers they have', () => {
    expect(practiceStreak([], evening)).toBe(0);
    expect(practiceStreak(practiceOn(8, 9, 9, 10), evening)).toBe(3);
  });

  it('goes on while today is not over yet', () => {
    expect(practiceStreak(practiceOn(8, 9), evening)).toBe(2);
  });

  it('forgives one missed day, but not two in a row', () => {
    expect(practiceStreak(practiceOn(6, 8, 10), evening)).toBe(3);
    expect(practiceStreak(practiceOn(6, 8), evening)).toBe(2);
    expect(practiceStreak(practiceOn(5, 6, 9, 10), evening)).toBe(2);
    expect(practiceStreak(practiceOn(6, 7), evening)).toBe(0);
  });
});
