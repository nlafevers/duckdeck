import { describe, expect, it } from 'vitest';
import { makeCuratedPhoto, makeTaxon } from './fixtures';
import { findLabelProblems, isHardToName, judgeLabel } from './labels';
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

  it('accepts what a wildlife agency published, and keeps what an expert verified', () => {
    expect(judgeLabel(photoWith(0, 0, { source: 'usfws' }), mallard)).toBe('agreed');
    expect(judgeLabel(photoWith(0, 1, { labelStatus: 'verified' }), mallard)).toBe('verified');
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
