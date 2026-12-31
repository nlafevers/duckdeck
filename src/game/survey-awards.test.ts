import { describe, expect, it } from 'vitest';
import { measureSurveys } from './survey-awards';
import type { SavedSurvey } from './survey-log';

/** The latest survey starts last. */
let minutes = 0;

const right = { taxon: 'mallard', seen: { birds: 4 }, reported: { birds: 4 } };
const wrongNumber = { taxon: 'gadwall', seen: { birds: 4 }, reported: { birds: 2 } };
const missed = { taxon: 'redhead', seen: { birds: 1 }, reported: {} };
const madeUp = { taxon: 'canvasback', seen: {}, reported: { birds: 1 } };

function makeSurvey(overrides: Partial<SavedSurvey> = {}): SavedSurvey {
  const startedAt = new Date(Date.UTC(2026, 11, 30, 0, minutes++)).toISOString();
  return {
    formatVersion: 1,
    id: crypto.randomUUID(),
    player: crypto.randomUUID(),
    length: 5,
    photoTime: null,
    naming: 'list',
    sexes: false,
    shown: overrides.length ?? 5,
    species: [right],
    value: 7,
    score: 7,
    startedAt,
    reportedAt: startedAt,
    appVersion: '1.0.0',
    engineVersion: 3,
    ...overrides,
  };
}

function earn(surveys: SavedSurvey[], earlier: string[] = []): string[] {
  const { badges } = measureSurveys(surveys, earlier);
  return badges.filter(({ earned }) => earned).map(({ id }) => id);
}

const streakOf = (surveys: SavedSurvey[]) => measureSurveys(surveys, []).streak;

describe('badges for surveys', () => {
  it('come with a perfect report, and a long one counts for the short ones too', () => {
    expect(earn([makeSurvey()])).toEqual(['survey/perfect-5']);
    expect(earn([makeSurvey({ length: 10 })])).toEqual(['survey/perfect-5', 'survey/perfect-10']);
    expect(earn([makeSurvey({ length: 20 })])).toEqual([
      'survey/perfect-5',
      'survey/perfect-10',
      'survey/perfect-20',
    ]);
  });

  it('count the photos that went by, not those that were planned', () => {
    expect(earn([makeSurvey({ length: 20, shown: 12 })])).not.toContain('survey/perfect-20');
    expect(earn([makeSurvey({ length: 20, shown: 4 })])).toEqual([]);
  });

  it('come with typed names, and with drakes and hens apart', () => {
    expect(earn([makeSurvey({ naming: 'typed' })])).toContain('survey/typed');
    const sexes = { drakes: 2, hens: 1 };
    const apart = { taxon: 'mallard', seen: sexes, reported: sexes };
    expect(earn([makeSurvey({ sexes: true, species: [apart] })])).toContain('survey/sexes');
    // Only birds whose sexes look alike came by, so there was nothing to tell apart.
    expect(earn([makeSurvey({ sexes: true })])).not.toContain('survey/sexes');
  });

  it.each([
    ['a wrong number', wrongNumber],
    ['a missed species', missed],
    ['a species that was not there', madeUp],
    [
      'drakes taken for hens',
      { taxon: 'mallard', seen: { drakes: 1, hens: 2 }, reported: { drakes: 2, hens: 1 } },
    ],
  ])('are not earned with %s', (_mistake, species) => {
    expect(earn([makeSurvey({ naming: 'typed', species: [right, species] })])).toEqual([]);
  });

  it('are kept once earned, and show the best try until then', () => {
    expect(earn([], ['survey/typed'])).toEqual(['survey/typed']);
    const tries = [
      makeSurvey({ species: [right, missed] }),
      makeSurvey({ species: [right, wrongNumber] }),
    ];
    expect(measureSurveys(tries, []).badges[0]).toMatchObject({ earned: false, best: 0.75 });
  });
});

describe('the streak for surveys', () => {
  it('starts and grows when every species is found, whatever the numbers', () => {
    expect(streakOf([])).toEqual({ current: 0, longest: 0 });
    expect(streakOf([makeSurvey()])).toEqual({ current: 1, longest: 1 });
    expect(streakOf([makeSurvey(), makeSurvey({ species: [wrongNumber] })])).toEqual({
      current: 2,
      longest: 2,
    });
  });

  it.each([
    ['missed', missed],
    ['made up', madeUp],
  ])('ends when a species is %s, and the longest one is kept', (_mistake, species) => {
    const bad = () => makeSurvey({ species: [right, species] });
    expect(streakOf([makeSurvey(), makeSurvey(), bad()])).toEqual({ current: 0, longest: 2 });
  });

  it('neither grows nor ends with a right report on very few photos', () => {
    expect(streakOf([makeSurvey(), makeSurvey({ shown: 2 })])).toMatchObject({ current: 1 });
  });
});
