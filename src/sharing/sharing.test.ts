import { describe, expect, it } from 'vitest';
import { collection } from '../packs/collection';
import { makeObservation } from './fixtures';
import { judgeObservation } from './judge';
import { readObservation } from './link';

describe('readObservation', () => {
  it('finds the number in links from the website, the app, and other countries', () => {
    for (const text of [
      'https://www.inaturalist.org/observations/71836700',
      'inaturalist.org/observations/71836700?tab=photos',
      'Check out my bird: https://www.inaturalist.org/observations/71836700 ',
      'https://uk.inaturalist.org/observations/71836700',
      'https://inaturalist.ca/observations/71836700#activity',
      ' 71836700 ',
    ]) {
      expect(readObservation(text), text).toBe(71836700);
    }
  });

  it('takes nothing else', () => {
    for (const text of [
      '',
      'Mallard',
      'https://www.inaturalist.org/photos/117021529',
      'https://www.inaturalist.org/observations/new',
      'https://example.com/observations/71836700',
      '0',
      '99999999999999999999',
    ]) {
      expect(readObservation(text), text).toBeNull();
    }
  });
});

describe('judgeObservation', () => {
  const judge = (overrides: object) =>
    judgeObservation({ results: [makeObservation(overrides)] }, collection);

  it('counts the photos with an accepted license, and the people who agree', () => {
    expect(judge({})).toEqual({ result: 'shared', taxon: 'mallard', photos: 1, agreeing: 1 });
    const photos = [{ license_code: 'cc0' }, { license_code: 'cc-by' }];
    expect(judge({ photos, identifications: [], quality_grade: 'needs_id' })).toEqual({
      result: 'shared',
      taxon: 'mallard',
      photos: 2,
      agreeing: 0,
    });
  });

  it('counts a subspecies for its species', () => {
    expect(judge({ taxon: { id: 236935, ancestor_ids: [1, 6930, 236935] } })).toMatchObject({
      taxon: 'mallard',
    });
  });

  it('refuses captive birds, other birds, and birds without a species', () => {
    expect(judge({ captive: true })).toEqual({ result: 'casual' });
    expect(judge({ quality_grade: 'casual' })).toEqual({ result: 'casual' });
    expect(judge({ taxon: { id: 13858, ancestor_ids: [1, 3, 13858] } })).toEqual({
      result: 'other-bird',
    });
    // Only the family.
    expect(judge({ taxon: { id: 6888, ancestor_ids: [1, 3, 6888] } })).toEqual({
      result: 'other-bird',
    });
    expect(judge({ taxon: null })).toEqual({ result: 'other-bird' });
  });

  it('refuses observations without an open license', () => {
    expect(judge({ photos: [] })).toEqual({ result: 'license' });
    expect(judge({ photos: [{ license_code: 'cc-by-nc' }, {}] })).toEqual({ result: 'license' });
  });
});
