import { describe, expect, it } from 'vitest';
import { makeAttempt, makeAttemptV2 } from '../content/fixtures';
import { practiceStreak, totalPoints } from './rewards';

/** Answers at noon on these days of January 2026, in the device's time zone. */
function practiceOn(...days: number[]) {
  return days.map((day) => makeAttempt({ answeredAt: new Date(2026, 0, day, 12).toISOString() }));
}

describe('totalPoints', () => {
  it('adds up the points that were saved with each answer', () => {
    const attempts = [makeAttempt(), makeAttempt({ given: 'redhead' }), makeAttempt()];
    expect(totalPoints(attempts)).toBe(2.6);
  });

  it('gives none for answers from before points were saved', () => {
    expect(totalPoints([makeAttemptV2()])).toBe(0);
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
