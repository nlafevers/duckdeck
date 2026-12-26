import { describe, expect, it } from 'vitest';
import {
  huntNamings,
  perfectHunt,
  pointsPerBird,
  scoreHunt,
  type HuntDifficulty,
  type HuntTally,
} from './hunt-score';

const stakes = { limit: 6, value: 100, badShotCost: 1 };
const perfect: HuntTally = { legal: 6, taken: 6, misnamed: 0, badShots: 0 };

describe('the score of a hunt', () => {
  it('is the value of a perfect hunt for a full bag without a mistake', () => {
    expect(scoreHunt(perfect, stakes)).toBe(100);
  });

  it('is how full the bag is, times the share of legal birds taken', () => {
    // A full bag after three times the limit (D-042).
    expect(scoreHunt({ ...perfect, legal: 18 }, stakes)).toBe(33.3);
    expect(scoreHunt({ ...perfect, taken: 3 }, stakes)).toBe(25);
    expect(scoreHunt({ ...perfect, legal: 3, taken: 3 }, stakes)).toBe(50);
  });

  it('loses as many perfect hunts for each bad shot as the player chose', () => {
    expect(scoreHunt({ ...perfect, badShots: 1 }, stakes)).toBe(0);
    expect(scoreHunt({ ...perfect, badShots: 2 }, stakes)).toBe(-100);
    expect(scoreHunt({ ...perfect, badShots: 1 }, { ...stakes, badShotCost: 3 })).toBe(-200);
  });

  it('pays nothing for a bird that was named wrong', () => {
    expect(scoreHunt({ ...perfect, misnamed: 6 }, stakes)).toBe(0);
    expect(scoreHunt({ ...perfect, misnamed: 2 }, stakes)).toBe(66.7);
  });

  it('is zero when nothing was legal', () => {
    expect(scoreHunt({ legal: 0, taken: 0, misnamed: 0, badShots: 0 }, stakes)).toBe(0);
  });
});

describe('the value of a perfect hunt', () => {
  const easiest: HuntDifficulty = {
    limits: { answerMs: null, photoMs: null },
    showBag: true,
    naming: 'none',
    strictNaming: false,
    strict: false,
  };

  it('grows with everything that makes the hunt harder', () => {
    const harder: Partial<HuntDifficulty>[] = [
      { limits: { answerMs: 10_000, photoMs: null } },
      { limits: { answerMs: null, photoMs: 2000 } },
      { showBag: false },
      { strict: true },
    ];
    for (const naming of huntNamings) {
      const hunt = { ...easiest, naming };
      for (const change of harder) {
        expect(perfectHunt(6, { ...hunt, ...change })).toBeGreaterThan(perfectHunt(6, hunt));
      }
    }
    expect(perfectHunt(6, { ...easiest, naming: 'choices' })).toBeGreaterThan(
      perfectHunt(6, easiest),
    );
    expect(perfectHunt(6, { ...easiest, naming: 'typed' })).toBeGreaterThan(
      perfectHunt(6, { ...easiest, naming: 'choices' }),
    );
  });

  it('does not pay for the name as if it were a second bird', () => {
    for (const naming of ['choices', 'typed'] as const) {
      expect(pointsPerBird({ ...easiest, naming })).toBeLessThan(1.5 * pointsPerBird(easiest));
    }
  });

  it('makes wrong names as bad shots worth the risk for players who know the names', () => {
    const settings = { ...easiest, naming: 'choices' } as const;
    /** The score of the average hunt, for a player who names this share of the birds right. */
    const average = (share: number, strictNaming: boolean) => {
      const value = perfectHunt(6, { ...settings, strictNaming });
      const misnamed = 6 * (1 - share);
      const tally = { legal: 6, taken: 6, misnamed, badShots: strictNaming ? misnamed : 0 };
      return scoreHunt(tally, { limit: 6, value, badShotCost: 1 });
    };
    expect(average(0.95, true)).toBeGreaterThan(average(0.95, false));
    expect(average(0.9, true)).toBeLessThan(average(0.9, false));
  });

  it('does not grow with a rule about names when the player names no birds', () => {
    expect(perfectHunt(6, { ...easiest, strictNaming: true })).toBe(perfectHunt(6, easiest));
  });

  it('pays the same for each bird, however large the limit is', () => {
    // A right decision between two is worth from 1 point to 2, as in the other modes (D-040).
    expect(pointsPerBird(easiest)).toBeGreaterThan(1);
    expect(pointsPerBird(easiest)).toBeLessThan(2);
    expect(perfectHunt(12, easiest)).toBeCloseTo(2 * perfectHunt(6, easiest), 0);
  });
});
