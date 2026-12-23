import { z } from 'zod';
import type { PackManifest } from './schema';

/*
 * The smaller copies of the pack photos that the site offers (D-074). The copies themselves are
 * never committed. The record lists them by photo ID, with what is needed to check them.
 */

export const photoFileSchema = z.strictObject({
  /** The photo ID and the start of the content's hash, so that a changed photo has a new name. */
  file: z.string().regex(/^[a-z0-9-]+\.webp$/),
  bytes: z.int().positive(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  /** The original that the copy was made from. */
  original: z.url({ protocol: /^https$/ }),
});
export type PhotoFile = z.infer<typeof photoFileSchema>;

export const photoFilesSchema = z.record(z.string(), photoFileSchema);
export type PhotoFiles = z.infer<typeof photoFilesSchema>;

/** Photos in the manifest that have no copy, or one that was made from another original. */
export function findPhotosWithoutCopy({ photos }: PackManifest, files: PhotoFiles): string[] {
  return photos.filter(({ id, imageUrl }) => files[id]?.original !== imageUrl).map(({ id }) => id);
}

/** Points a manifest at the copies on DuckDeck's own photo site, and gives their sizes. */
export function hostPhotos(manifest: PackManifest, files: PhotoFiles, site: string): PackManifest {
  return {
    ...manifest,
    photos: manifest.photos.map((photo) => {
      const copy = files[photo.id];
      if (copy?.original !== photo.imageUrl) throw new Error(`Photo ${photo.id} has no copy`);
      return { ...photo, imageUrl: new URL(copy.file, site).href, bytes: copy.bytes };
    }),
  };
}
