import { describe, expect, it } from 'vitest';
import { makeCuratedPhoto } from './fixtures';
import type { PhotoTags } from './schema';
import { readTraits, type Traits } from './traits';

/** An adult drake in breeding plumage. */
const { tags } = makeCuratedPhoto(1);

describe('readTraits', () => {
  it.each<[string, Partial<PhotoTags>, Traits]>([
    ['a drake', {}, { sex: 'drake', age: 'adult', eclipse: 'no' }],
    ['a hen', { sex: 'female' }, { sex: 'hen', age: 'adult', eclipse: 'no' }],
    ['a drake in eclipse', { plumage: 'eclipse' }, { sex: 'drake', age: 'adult', eclipse: 'yes' }],
    [
      'a young bird',
      { sex: 'unknown', age: 'juvenile', plumage: 'juvenile' },
      { age: 'young', eclipse: 'no' },
    ],
    ['a pair', { sex: 'mixed', plumage: 'unknown' }, { age: 'adult' }],
    ['a drake in unknown plumage', { plumage: 'unknown' }, { sex: 'drake', age: 'adult' }],
    ['an unknown bird', { sex: 'unknown', age: 'unknown', plumage: 'unknown' }, {}],
  ])('reads %s', (_, changes, expected) => {
    expect(readTraits({ ...tags, ...changes }, { group: 'dabbler' })).toEqual(expected);
  });

  it('tells only the age of birds whose sexes look alike', () => {
    expect(readTraits(tags, { group: 'goose' })).toEqual({ age: 'adult' });
  });
});
