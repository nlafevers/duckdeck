import { describe, expect, it } from 'vitest';
import { makeCuratedPhoto, makeForm, makeForms } from './fixtures';
import type { PhotoTags } from './schema';
import { listTraitValues, readTraits, type Traits } from './traits';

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
    expect(readTraits({ ...tags, ...changes }, { group: 'dabbler', hasEclipse: true })).toEqual(
      expected,
    );
  });

  it('tells only the age of birds whose sexes look alike', () => {
    expect(readTraits(tags, { group: 'goose', hasEclipse: false })).toEqual({ age: 'adult' });
  });

  it('tells nothing about eclipse plumage where drakes look the same all year', () => {
    const scoter = { group: 'sea-duck', hasEclipse: false } as const;
    expect(readTraits(tags, scoter)).toEqual({ sex: 'drake', age: 'adult' });
  });

  it('tells the form when it is tagged', () => {
    const goose = { group: 'goose', hasEclipse: false, ...makeForms(makeForm('island')) } as const;
    expect(readTraits({ ...tags, form: 'island' }, goose)).toEqual({
      form: 'island',
      age: 'adult',
    });
    expect(readTraits(tags, goose)).toEqual({ age: 'adult' });
  });
});

describe('listTraitValues', () => {
  it('lists the forms of a species, and one value for all the others', () => {
    const { forms } = makeForms(makeForm('island'), makeForm('coastal'));
    expect(listTraitValues('form', { forms })).toEqual(['island', 'coastal', 'other']);
    expect(
      listTraitValues('form', {
        forms: { listed: forms?.listed ?? [], hasOthers: false },
      }),
    ).toEqual(['island', 'coastal']);
    expect(listTraitValues('form', {})).toEqual([]);
  });
});
