import type { Pack, PackManifest, Photo, Region } from '../content/schema';
import { buildDeck, type Deck } from '../game/deck';
import { listFilterOptions } from '../game/filters';

/*
 * What players can download to play without a connection (D-060). A download is the photos of one
 * pack that show the birds of one flyway. Flyways share most of their birds, so each photo is kept
 * once, for as long as any chosen download needs it.
 */

export interface Download {
  id: string;
  pack: Pack;
  flyway: Region;
  photos: Photo[];
}

export function listDownloads(manifests: readonly PackManifest[]): Download[] {
  return manifests.flatMap((manifest) =>
    listFilterOptions([manifest]).flyways.flatMap((flyway) => {
      const filters = { flyways: [flyway.id], packs: [manifest.pack.id], distantLookAlikes: false };
      const photos = buildDeck([manifest], filters).photos.map(({ photo }) => photo);
      if (photos.length === 0) return [];
      return [{ id: `${manifest.pack.id}/${flyway.id}`, pack: manifest.pack, flyway, photos }];
    }),
  );
}

export function sumBytes(photos: readonly Photo[]): number {
  return photos.reduce((sum, { bytes }) => sum + bytes, 0);
}

/** The photos of a download that are not on the device yet. `stored` holds image URLs. */
export function findMissing({ photos }: Download, stored: ReadonlySet<string>): Photo[] {
  return photos.filter(({ imageUrl }) => !stored.has(imageUrl));
}

/** The image URLs on the device that no chosen download needs. */
export function findUnneeded(
  downloads: readonly Download[],
  chosen: readonly string[],
  stored: ReadonlySet<string>,
): string[] {
  const needed = new Set(
    downloads
      .filter(({ id }) => chosen.includes(id))
      .flatMap(({ photos }) => photos.map(({ imageUrl }) => imageUrl)),
  );
  return [...stored].filter((url) => !needed.has(url));
}

/** The part of a deck that can be played without a connection. */
export function onlyStored(deck: Deck, stored: ReadonlySet<string>): Deck {
  return { ...deck, photos: deck.photos.filter(({ photo }) => stored.has(photo.imageUrl)) };
}
