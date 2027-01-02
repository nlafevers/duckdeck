import { describe, expect, it } from 'vitest';
import { makeDeck } from '../content/fixtures';
import type { PhotoTags } from '../content/schema';
import { findComparison, type ComparisonOptions } from './find-comparison';
import type { DeckPhoto } from '../game/deck';

const [first, second, third] = makeDeck().photos.filter(
  ({ photo }) => photo.taxon === 'redhead',
) as [DeckPhoto, DeckPhoto, DeckPhoto];
const { tags: drake } = first.photo;

function withTags(source: DeckPhoto, changes: Partial<PhotoTags>): DeckPhoto {
  return { ...source, photo: { ...source.photo, tags: { ...drake, ...changes } } };
}

const photos = [
  first,
  withTags(second, { sex: 'female' }),
  withTags(third, { sex: 'female', pose: 'flying' }),
] as const;
const none = new Set<string>();

function find(options: Partial<ComparisonOptions>, taxon = 'redhead') {
  const all = { like: drake, upcoming: none, seen: none, ...options };
  return findComparison(photos, taxon, all)?.photo.id;
}

describe('findComparison', () => {
  it('picks a bird that looks alike, and then the same pose', () => {
    expect(find({})).toBe(photos[0].photo.id);
    expect(find({ like: { ...drake, sex: 'female' } })).toBe(photos[1].photo.id);
    expect(find({ like: { ...drake, sex: 'female', pose: 'flying' } })).toBe(photos[2].photo.id);
  });

  it('prefers a photo that the player has seen when two are as good', () => {
    const twins = [first, second];
    const options = { like: drake, upcoming: none, seen: new Set([second.photo.id]) };
    expect(findComparison(twins, 'redhead', options)).toBe(second);
  });

  it('never shows a photo that the round still asks about, or another bird', () => {
    expect(find({ upcoming: new Set([photos[0].photo.id]) })).not.toBe(photos[0].photo.id);
    expect(find({}, 'mallard')).toBeUndefined();
  });
});
