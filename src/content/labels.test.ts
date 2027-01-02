import { describe, expect, it } from 'vitest';
import { makeCuratedPhoto, makeForm, makeForms, makeTaxon } from './fixtures';
import { canReturn, findLabelProblems, isFormAgreed, isHardToName, judgeLabel } from './labels';
import type { CuratedPhoto } from './schema';

const mallard = makeTaxon('mallard');

function photoWith(agreeing: number, disagreeing = 0, overrides: Partial<CuratedPhoto> = {}) {
  const identifications = { agreeing, disagreeing, checked: '2026-01-01' };
  return makeCuratedPhoto(1, { identifications, ...overrides });
}

/** Tags of a photo that is hard to name: a hen far away, in bad light. */
const { tags } = makeCuratedPhoto(1);
const hardTags = { ...tags, sex: 'female', distance: 'far', light: 'backlit' } as const;

describe('judgeLabel', () => {
  it('needs two people besides the photographer', () => {
    expect(judgeLabel(photoWith(1), mallard)).toBe('unverified');
    expect(judgeLabel(photoWith(2), mallard)).toBe('agreed');
  });

  it('needs three people for a photo that is hard to name', () => {
    const hard = { tags: hardTags };
    expect(isHardToName(photoWith(2, 0, hard), mallard)).toBe(true);
    expect(judgeLabel(photoWith(2, 0, hard), mallard)).toBe('unverified');
    expect(judgeLabel(photoWith(3, 0, hard), mallard)).toBe('agreed');
  });

  it('does not accept a photo that someone disagrees about', () => {
    expect(judgeLabel(photoWith(9, 1), mallard)).toBe('unverified');
  });

  it('accepts what players confirmed, unless somebody on iNaturalist disagrees', () => {
    const review = { agreeing: 6, voted: 7, found: '2027-02-01' };
    expect(judgeLabel(photoWith(1, 0, { review }), mallard)).toBe('agreed');
    expect(judgeLabel(photoWith(1, 1, { review }), mallard)).toBe('unverified');
  });

  it('accepts what a wildlife agency published, and keeps what an expert verified', () => {
    expect(judgeLabel(photoWith(0, 0, { source: 'usfws' }), mallard)).toBe('agreed');
    expect(judgeLabel(photoWith(0, 1, { labelStatus: 'verified' }), mallard)).toBe('verified');
  });
});

describe('photos from Wikimedia Commons', () => {
  const commons = { source: 'wikimedia-commons' } as const;
  const problemsOf = (photo: CuratedPhoto) =>
    findLabelProblems([{ taxon: 'mallard', photos: [photo] }], [mallard]);

  it('are trusted when a wildlife agency published them', () => {
    const photo = photoWith(0, 0, { ...commons, agency: 'U.S. Fish and Wildlife Service' });
    expect(judgeLabel(photo, mallard)).toBe('agreed');
    expect(problemsOf({ ...photo, labelStatus: 'agreed' })).toEqual([]);
  });

  it('are held back for players to name when anybody else published them', () => {
    const photo = photoWith(0, 0, { ...commons, labelStatus: 'unverified' });
    expect(judgeLabel(photo, mallard)).toBe('unverified');
    expect(problemsOf(photo)).toEqual([expect.stringContaining('has to be held back')]);
    expect(problemsOf({ ...photo, heldBack: true })).toEqual([]);
  });

  it('are the only ones whose record names an agency', () => {
    const photo = photoWith(2, 0, { agency: 'U.S. Fish and Wildlife Service' });
    expect(problemsOf(photo)).toEqual([expect.stringContaining('name an agency')]);
  });
});

describe('photos from Artsobservasjoner', () => {
  const norwegian = { source: 'artsobservasjoner', identifications: undefined } as const;
  const problemsOf = (photo: CuratedPhoto) =>
    findLabelProblems([{ taxon: 'mallard', photos: [photo] }], [mallard]);

  it('are trusted when a validator approved them, also when they are hard to name', () => {
    const photo = photoWith(0, 0, { ...norwegian, validator: 'Per Hansen', tags: hardTags });
    expect(judgeLabel(photo, mallard)).toBe('agreed');
    expect(problemsOf({ ...photo, labelStatus: 'agreed' })).toEqual([]);
  });

  it('are held back for players to name without a validator', () => {
    const photo = photoWith(0, 0, { ...norwegian, labelStatus: 'unverified' });
    expect(judgeLabel(photo, mallard)).toBe('unverified');
    expect(problemsOf(photo)).toEqual([expect.stringContaining('has to be held back')]);
    expect(problemsOf({ ...photo, labelStatus: 'agreed' })).toEqual([
      expect.stringContaining('too few people agree'),
    ]);
  });

  it('need a validator who did not take the photo', () => {
    const photo = photoWith(0, 0, { ...norwegian, author: 'Kari', validator: 'Kari' });
    expect(problemsOf(photo)).toEqual([expect.stringContaining('cannot be the validator')]);
  });

  it('are the only ones whose record names a validator', () => {
    const photo = photoWith(2, 0, { validator: 'Per Hansen' });
    expect(problemsOf(photo)).toEqual([expect.stringContaining('name a validator')]);
  });
});

describe('canReturn', () => {
  const doubt = { pickedInstead: 'gadwall', picked: 6, asked: 7, agreeing: 3, found: '2027-02-01' };

  it('needs two more people than when players doubted the photo, and nobody against', () => {
    const doubted = { heldBack: true, doubt } as const;
    expect(canReturn(photoWith(4, 0, doubted))).toBe(false);
    expect(canReturn(photoWith(5, 0, doubted))).toBe(true);
    expect(canReturn(photoWith(5, 1, doubted))).toBe(false);
  });

  it('is only about photos that are held back because of a doubt', () => {
    expect(canReturn(photoWith(5, 0, { heldBack: true }))).toBe(false);
    expect(canReturn(photoWith(5, 0, { doubt }))).toBe(false);
  });
});

describe('isFormAgreed', () => {
  const withForm = (agreeing: number, disagreeing = 0) =>
    photoWith(9, 0, {
      tags: { ...tags, form: 'island' },
      formIdentifications: { agreeing, disagreeing, checked: '2026-01-01' },
    });

  it('needs two people who name the form, and nobody who names another one', () => {
    expect(isFormAgreed(withForm(1))).toBe(false);
    expect(isFormAgreed(withForm(2))).toBe(true);
    expect(isFormAgreed(withForm(9, 1))).toBe(false);
  });

  it('accepts what a wildlife agency published', () => {
    expect(isFormAgreed({ ...withForm(0), source: 'usfws' })).toBe(true);
  });

  it('is needed for every photo that is tagged with a form', () => {
    const taxon = { ...mallard, ...makeForms(makeForm('island')) };
    const find = (photo: CuratedPhoto) =>
      findLabelProblems([{ taxon: 'mallard', photos: [photo] }], [taxon]);
    expect(find(withForm(2))).toEqual([]);
    expect(find(withForm(1))).toEqual(['Photo inat-1: too few people agree on the form island']);
  });
});

describe('findLabelProblems', () => {
  const find = (photo: CuratedPhoto) =>
    findLabelProblems([{ taxon: 'mallard', photos: [photo] }], [mallard]);

  it('accepts agreed photos, and unverified ones that are held back', () => {
    expect(find(photoWith(2))).toEqual([]);
    expect(find(photoWith(0, 0, { labelStatus: 'unverified', heldBack: true }))).toEqual([]);
  });

  it('reports a photo that claims more agreement than it has', () => {
    expect(find(photoWith(1))).toEqual(['Photo inat-1: too few people agree on the species']);
  });

  it('reports an unverified photo that is not held back', () => {
    expect(find(photoWith(1, 0, { labelStatus: 'unverified' }))).toEqual([
      'Photo inat-1: is unverified, so it has to be held back',
    ]);
  });
});
