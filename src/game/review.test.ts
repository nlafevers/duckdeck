import { describe, expect, it } from 'vitest';
import { updateReview } from './review';

const day = 24 * 60 * 60 * 1000;

describe('updateReview', () => {
  it('starts only when a card is missed', () => {
    expect(updateReview(undefined, true, 0)).toBeUndefined();
    expect(updateReview(undefined, false, 5)).toEqual({ step: 0, due: 5 });
  });

  it('waits longer after each right answer, and then ends', () => {
    const missed = updateReview(undefined, false, 0);
    const first = updateReview(missed, true, 10);
    expect(first).toEqual({ step: 1, due: 10 + day });
    const second = updateReview(first, true, 2 * day);
    expect(second).toEqual({ step: 2, due: 9 * day });
    expect(updateReview(second, true, 10 * day)).toBeUndefined();
  });

  it('does not count a right answer before the card is due', () => {
    const review = { step: 1, due: day };
    expect(updateReview(review, true, day - 1)).toBe(review);
  });

  it('starts over after another miss', () => {
    expect(updateReview({ step: 2, due: 9 * day }, false, day)).toEqual({ step: 0, due: day });
  });
});
