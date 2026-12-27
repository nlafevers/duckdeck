import { describe, expect, it } from 'vitest';
import { closeness, perfectReport, pointsPerPhoto, scoreSurvey } from './survey-score';

const birds = (seen: number, reported: number) => ({
  seen: seen > 0 ? { birds: seen } : {},
  reported: reported > 0 ? { birds: reported } : {},
});

describe('how close a number is', () => {
  it('counts too many birds as wrong as too few', () => {
    expect(closeness({ birds: 4 }, { birds: 5 })).toBe(0.8);
    expect(closeness({ birds: 5 }, { birds: 4 })).toBe(0.8);
    expect(closeness({ birds: 3 }, { birds: 3 })).toBe(1);
    expect(closeness({ birds: 3 }, {})).toBe(0);
    expect(closeness({}, { birds: 3 })).toBe(0);
  });

  it('looks at drakes and hens apart', () => {
    expect(closeness({ drakes: 3, hens: 2 }, { drakes: 3, hens: 2 })).toBe(1);
    // The number is right, but 2 hens are missing, and 2 drakes were not there.
    expect(closeness({ drakes: 3, hens: 2 }, { drakes: 5, hens: 0 })).toBeCloseTo(3 / 7);
  });
});

describe('the score of a survey', () => {
  const [goose, mallard, bufflehead] = [birds(12, 12), birds(4, 4), birds(2, 2)];

  it('counts every species the same', () => {
    expect(scoreSurvey([goose, mallard, bufflehead, birds(1, 1)], 16)).toBe(16);
    expect(scoreSurvey([birds(12, 11), birds(4, 3), bufflehead, birds(1, 1)], 16)).toBe(14.7);
    expect(scoreSurvey([birds(12, 10), mallard, bufflehead, birds(1, 0)], 16)).toBe(11.3);
    expect(scoreSurvey([goose, birds(4, 0), birds(2, 0), birds(1, 0)], 16)).toBe(4);
  });

  it('loses twice when one species is taken for another', () => {
    const wrong = [goose, mallard, bufflehead, birds(1, 0), birds(0, 1)];
    expect(scoreSurvey(wrong, 16)).toBe(9.6);
  });

  it('never goes below zero', () => {
    expect(scoreSurvey([birds(1, 0), birds(0, 99)], 16)).toBe(0);
    expect(scoreSurvey([], 16)).toBe(0);
  });
});

describe('the value of a survey', () => {
  const plain = { way: 'look-alikes', limits: { answerMs: null, photoMs: null } } as const;
  const quick = { answerMs: null, photoMs: 2000 };

  it('grows with everything that makes it harder', () => {
    const easiest = pointsPerPhoto(plain, false);
    const withSex = pointsPerPhoto(plain, true);
    const typed = pointsPerPhoto({ ...plain, way: 'typed' }, false);
    const flush = pointsPerPhoto({ ...plain, limits: quick }, false);
    expect(easiest).toBeCloseTo(1.44, 2);
    for (const harder of [withSex, typed, flush]) expect(harder).toBeGreaterThan(easiest * 1.09);
    expect(pointsPerPhoto({ way: 'typed', limits: quick }, true)).toBeCloseTo(3.82, 2);
  });

  it('pays for the sex only where drakes and hens look different', () => {
    const [duck, goose] = [{ asksSex: true }, { asksSex: false }];
    const value = perfectReport([duck, duck, goose], plain);
    expect(value).toBeLessThan(perfectReport([duck, duck, duck], plain));
    expect(value).toBeGreaterThan(perfectReport([goose, goose, goose], plain));
  });
});
