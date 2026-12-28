import { describe, expect, it } from 'vitest';
import { makePlayableManifest } from '../content/fixtures';
import { buildDeck, onlyTested } from './deck';
import type { Filters } from './filters';

const manifest = makePlayableManifest();

function build(filters: Partial<Filters>) {
  return buildDeck([manifest], {
    flyways: ['east', 'west'],
    packs: ['test-pack'],
    distantLookAlikes: false,
    ...filters,
  });
}

function weights(filters: Partial<Filters>) {
  return Object.fromEntries(build(filters).taxa.map(({ taxon, weight }) => [taxon.id, weight]));
}

describe('buildDeck', () => {
  it('leaves out species that do not occur in the selected flyways, and their photos', () => {
    const deck = build({ flyways: ['west'] });
    expect(deck.taxa.map(({ taxon }) => taxon.id)).not.toContain('wood-duck');
    expect(deck.photos.map(({ photo }) => photo.taxon)).not.toContain('wood-duck');
    expect(deck.photos).toHaveLength(15);
  });

  it('weights species by how common they are in the selected flyways', () => {
    expect(weights({ flyways: ['east'] })).toMatchObject({
      redhead: 1,
      bufflehead: 4,
      'american-coot': 2,
    });
    expect(weights({ flyways: ['west'] })).toMatchObject({
      redhead: 4,
      bufflehead: 1,
      'american-coot': 2,
    });
  });

  it('uses the flyway where a species is most common when several are selected', () => {
    expect(weights({})).toMatchObject({
      redhead: 4,
      bufflehead: 4,
      'american-coot': 2,
      'ruddy-duck': 1,
    });
  });

  it('draws only from selected packs, and counts shared species and photos once', () => {
    const other = { ...manifest, pack: { ...manifest.pack, id: 'other-pack' } };
    const filters = { flyways: ['east'], distantLookAlikes: false };
    const both = buildDeck([manifest, other], { ...filters, packs: ['test-pack', 'other-pack'] });
    expect(both.taxa).toHaveLength(6);
    expect(both.photos).toHaveLength(18);

    const one = buildDeck([manifest, other], { ...filters, packs: ['other-pack'] });
    expect(new Set(one.photos.map(({ pack }) => pack))).toEqual(new Set(['other-pack']));
  });

  it('keeps new photos out of the challenges', () => {
    const deck = build({});
    const [first, ...others] = deck.photos;
    if (!first) throw new Error('There are photos');
    const isNew = { ...first, photo: { ...first.photo, isNew: true as const } };
    expect(onlyTested({ ...deck, photos: [isNew, ...others] }).photos).toEqual(others);
  });

  it('adds look-alikes from other flyways only when asked', () => {
    expect(build({ flyways: ['west'] }).distantLookAlikes).toEqual([]);
    const deck = build({ flyways: ['west'], distantLookAlikes: true });
    expect(deck.distantLookAlikes.map(({ id }) => id)).toEqual(['wood-duck']);
    expect(deck.taxa.map(({ taxon }) => taxon.id)).not.toContain('wood-duck');
  });
});
