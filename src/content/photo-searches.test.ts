import { describe, expect, it } from 'vitest';
import { makeTaxon } from './fixtures';
import { findLastSearch, findPhotoSearchProblems } from './photo-searches';
import type { PhotoSearches } from './schema';

const taxa = [makeTaxon('mallard')];

function makeSearches(overrides: Partial<PhotoSearches> = {}): PhotoSearches {
  return {
    searches: [
      { id: 'spring', source: 'inaturalist', description: 'April.', date: '2026-12-01' },
      { id: 'flight', source: 'wikimedia-commons', description: 'Flight.', date: '2026-12-28' },
    ],
    gaps: [{ taxon: 'mallard', kind: 'hen-flight', searches: ['spring', 'flight'] }],
    ...overrides,
  };
}

describe('findPhotoSearchProblems', () => {
  it('accepts a complete record', () => {
    expect(findPhotoSearchProblems(makeSearches(), taxa)).toEqual([]);
  });

  it('finds references that lead nowhere', () => {
    const problems = findPhotoSearchProblems(
      makeSearches({
        gaps: [
          { taxon: 'mallard', kind: 'hen-flight', searches: ['autumn'] },
          { taxon: 'dodo', kind: 'young', searches: ['spring'] },
        ],
      }),
      taxa,
    );
    expect(problems).toEqual([
      expect.stringContaining('search autumn does not exist'),
      expect.stringContaining('young photos of dodo: the taxon does not exist'),
    ]);
  });

  it('refuses kinds that players do not have to know, and anything listed twice', () => {
    const { searches, gaps } = makeSearches();
    const problems = findPhotoSearchProblems(
      {
        searches: [...searches, ...searches.slice(0, 1)],
        gaps: [...gaps, ...gaps, { taxon: 'mallard', kind: 'adult-water', searches: ['spring'] }],
      },
      taxa,
    );
    expect(problems).toEqual([
      'Photo search spring is listed twice',
      'Photo searches: hen-flight photos of mallard are listed twice',
      expect.stringContaining('players do not have to know that kind'),
    ]);
  });
});

describe('findLastSearch', () => {
  it('gives the newest day, or null for a kind that nobody looked for', () => {
    expect(findLastSearch(makeSearches(), 'mallard', 'hen-flight')).toBe('2026-12-28');
    expect(findLastSearch(makeSearches(), 'mallard', 'young')).toBeNull();
  });
});
