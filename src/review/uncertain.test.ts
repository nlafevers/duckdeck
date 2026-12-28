import { describe, expect, it } from 'vitest';
import { makeCuratedPhoto, makeTaxon } from '../content/fixtures';
import type { CuratedPhoto } from '../content/schema';
import { isUncertain, listHosted, listOpenTraits, listUncertainPhotos } from './uncertain';

const scaup = makeTaxon('lesser-scaup', { group: 'diver', lookAlikes: ['greater-scaup'] });
const taxa = [
  scaup,
  makeTaxon('greater-scaup', { group: 'diver' }),
  makeTaxon('redhead', { group: 'diver' }),
  makeTaxon('canvasback', { group: 'diver' }),
  makeTaxon('ring-necked-duck', { group: 'diver' }),
  makeTaxon('tufted-duck', { group: 'diver' }),
  makeTaxon('bufflehead', { group: 'diver' }),
  makeTaxon('mallard'),
  makeTaxon('snow-goose', { group: 'goose', hasEclipse: false }),
];

const uncertain = { heldBack: true, labelStatus: 'unverified' } as const;
const doubt: CuratedPhoto['doubt'] = {
  pickedInstead: 'mallard',
  picked: 6,
  asked: 8,
  agreeing: 2,
  found: '2026-12-01',
};

describe('isUncertain', () => {
  it('knows photos that somebody has to name from those that are only kept for later', () => {
    expect(isUncertain(makeCuratedPhoto(1, uncertain))).toBe(true);
    expect(isUncertain(makeCuratedPhoto(1, { heldBack: true, doubt }))).toBe(true);
    expect(isUncertain(makeCuratedPhoto(1, { heldBack: true }))).toBe(false);
    // It has come back since players doubted it.
    expect(isUncertain(makeCuratedPhoto(1, { doubt }))).toBe(false);
  });
});

describe('listOpenTraits', () => {
  const { tags } = makeCuratedPhoto(1);

  it('asks only about what the tags leave open', () => {
    expect(listOpenTraits({ tags }, scaup)).toEqual([]);
    const unknown = { ...tags, sex: 'unknown', age: 'unknown', plumage: 'unknown' } as const;
    expect(listOpenTraits({ tags: unknown }, scaup)).toEqual(['sex', 'age', 'eclipse']);
    expect(listOpenTraits({ tags: { ...unknown, sex: 'female' } }, scaup)).toEqual(['age']);
  });

  it('asks nothing about the sex of a pair or of a young bird', () => {
    const pair = { ...tags, sex: 'mixed', plumage: 'unknown' } as const;
    expect(listOpenTraits({ tags: pair }, scaup)).toEqual([]);
    const young = { ...tags, sex: 'unknown', age: 'juvenile', plumage: 'juvenile' } as const;
    expect(listOpenTraits({ tags: young }, scaup)).toEqual([]);
  });

  it('does not ask about what nobody can see', () => {
    const goose = makeTaxon('snow-goose', { group: 'goose' });
    const unknown = { ...tags, sex: 'unknown', age: 'unknown', plumage: 'unknown' } as const;
    expect(listOpenTraits({ tags: unknown }, goose)).toEqual(['age']);
  });
});

describe('listUncertainPhotos', () => {
  const photo = (number: number, changes: Partial<CuratedPhoto> = uncertain) =>
    makeCuratedPhoto(number, changes);

  it('starts with birds that have few photos in the game, and mixes the birds', () => {
    const curations = [
      { taxon: 'mallard', photos: [photo(1), photo(2), photo(3, {}), photo(4, {})] },
      { taxon: 'lesser-scaup', photos: [photo(5), photo(6), photo(7, {})] },
    ];
    expect(listUncertainPhotos(curations, taxa).map(({ id }) => id)).toEqual([
      'inat-5',
      'inat-1',
      'inat-6',
      'inat-2',
    ]);
  });

  it('offers the label among similar birds, and does not say which one it is', () => {
    const [listed] = listUncertainPhotos([{ taxon: 'lesser-scaup', photos: [photo(1)] }], taxa);
    expect(listed?.choices).toHaveLength(6);
    expect(listed?.choices).toEqual(expect.arrayContaining(['lesser-scaup', 'greater-scaup']));
    expect(Object.keys(listed ?? {})).not.toContain('taxon');
    expect(Object.keys(listed ?? {})).not.toContain('labelStatus');
  });

  it('offers the bird that players took a doubted photo for', () => {
    const doubted = photo(1, { heldBack: true, doubt });
    const [listed] = listUncertainPhotos([{ taxon: 'lesser-scaup', photos: [doubted] }], taxa);
    expect(listed?.choices).toHaveLength(6);
    expect(listed?.choices).toEqual(expect.arrayContaining(['lesser-scaup', 'mallard']));
  });
});

it('keeps copies of the uncertain photos, but not of those kept for later', () => {
  const photos = [
    makeCuratedPhoto(1),
    makeCuratedPhoto(2, uncertain),
    makeCuratedPhoto(3, { heldBack: true }),
  ];
  const [hosted] = listHosted([{ taxon: 'mallard', photos }]);
  expect(hosted?.photos.map(({ id }) => id)).toEqual(['inat-1', 'inat-2']);
});
