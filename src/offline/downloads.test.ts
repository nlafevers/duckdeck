import { describe, expect, it } from 'vitest';
import { makePlayableManifest } from '../content/fixtures';
import { buildDeck } from '../game/deck';
import { findMissing, findUnneeded, listDownloads, onlyStored, sumBytes } from './downloads';

// In the fixture, the Wood Duck lives only in the east. The other five species live in both.
const manifest = makePlayableManifest();
const downloads = listDownloads([manifest]);
const [east, west] = downloads;
if (!east || !west) throw new Error('The fixture has no two flyways');
const urls = (photos: readonly { imageUrl: string }[]) => photos.map(({ imageUrl }) => imageUrl);

describe('downloads', () => {
  it('hold the photos of one flyway of a pack', () => {
    expect(downloads.map(({ id }) => id)).toEqual(['test-pack/east', 'test-pack/west']);
    expect(east.photos).toHaveLength(18);
    expect(west.photos).toHaveLength(15);
    expect(west.photos.map(({ taxon }) => taxon)).not.toContain('wood-duck');
    expect(sumBytes(west.photos)).toBe(15 * 200_000);
  });

  it('leave out what is on the device already', () => {
    const stored = new Set(urls(west.photos));
    expect(findMissing(west, stored)).toEqual([]);
    expect(findMissing(east, stored).map(({ taxon }) => taxon)).toEqual(
      Array.from({ length: 3 }, () => 'wood-duck'),
    );
  });

  it('keep the photos that another chosen download needs', () => {
    const stored = new Set(urls(east.photos));
    const unneeded = findUnneeded(downloads, [west.id], stored);
    expect(unneeded.sort()).toEqual(urls(findMissing(east, new Set(urls(west.photos)))).sort());
    expect(findUnneeded(downloads, [east.id, west.id], stored)).toEqual([]);
    expect(findUnneeded(downloads, [], stored)).toHaveLength(18);
  });

  it('drop photos that the pack no longer has', () => {
    const old = 'https://example.org/old.jpg';
    expect(findUnneeded(downloads, [east.id], new Set([old, ...urls(east.photos)]))).toEqual([old]);
  });

  it('limit the deck to photos on the device', () => {
    const deck = buildDeck([manifest], {
      flyways: ['east', 'west'],
      packs: ['test-pack'],
      distantLookAlikes: false,
    });
    const [first] = deck.photos;
    const limited = onlyStored(deck, new Set([first?.photo.imageUrl ?? '']));
    expect(limited.photos).toEqual([first]);
    expect(limited.taxa).toEqual(deck.taxa);
  });
});
