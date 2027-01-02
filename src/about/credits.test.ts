import { describe, expect, it } from 'vitest';
import { makePlayableManifest } from '../content/fixtures';
import { listCredits } from './credits';

const manifest = makePlayableManifest();

describe('listCredits', () => {
  it('lists every photo once, under its species', () => {
    const { species } = listCredits([manifest, { ...manifest }]);
    const listed = species.flatMap(({ photos }) => photos.map(({ photo }) => photo.id));
    expect(listed.toSorted()).toEqual(manifest.photos.map(({ id }) => id).toSorted());
    for (const { taxon, photos } of species) {
      expect(photos.every(({ photo }) => photo.taxon === taxon.id)).toBe(true);
    }
  });

  it('sorts the species by name', () => {
    const names = listCredits([manifest]).species.map(({ taxon }) => taxon.commonName);
    expect(names).toEqual(names.toSorted());
  });

  it('says which photos some cards show only in part', () => {
    const whole = manifest.photos[0]?.id;
    const cards = manifest.cards.filter(({ photo, crop }) => photo !== whole || crop === null);
    const photos = listCredits([{ ...manifest, cards }]).species.flatMap((entry) => entry.photos);
    expect(photos.filter(({ cropped }) => !cropped).map(({ photo }) => photo.id)).toEqual([whole]);
  });

  it('lists the sources behind the ranges once', () => {
    expect(listCredits([manifest, manifest]).sources).toEqual(manifest.sources);
  });
});
