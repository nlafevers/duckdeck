import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import * as prettier from 'prettier';
import { photoFilesSchema, type PhotoFile, type PhotoFiles } from '../../src/content/photo-files';
import type { Photo } from '../../src/content/schema';
import { contentDir } from '../content/load';

export const photoFilesPath = path.join(contentDir, 'photo-files.json');
/** Where the copies are kept on this computer. */
export const photoFolder = path.join(contentDir, '.cache/photos');

/** The longest side of a copy, in pixels. The originals from iNaturalist are no larger. */
export const longestSide = 1024;

export function hashOf(data: Uint8Array): string {
  return createHash('sha256').update(data).digest('hex');
}

export function describeFile({ id, imageUrl }: Photo, data: Uint8Array): PhotoFile {
  const sha256 = hashOf(data);
  return {
    file: `${id}-${sha256.slice(0, 8)}.webp`,
    bytes: data.length,
    sha256,
    original: imageUrl,
  };
}

/** Photos that have no copy yet, or whose copy was made from another original or is not here. */
export function findWithoutCopy(
  photos: readonly Photo[],
  files: PhotoFiles,
  present: ReadonlySet<string>,
): Photo[] {
  return photos.filter(({ id, imageUrl }) => {
    const known = files[id];
    return known?.original !== imageUrl || !present.has(known.file);
  });
}

/** The record without photos that left the packs, sorted so that changes are easy to read. */
export function tidyFiles(photos: readonly Photo[], files: PhotoFiles): PhotoFiles {
  return Object.fromEntries(
    photos
      .flatMap(({ id }) => {
        const file = files[id];
        return file ? [[id, file] as const] : [];
      })
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  );
}

export async function loadPhotoFiles(): Promise<PhotoFiles> {
  return photoFilesSchema.parse(JSON.parse(await readFile(photoFilesPath, 'utf8')));
}

export async function savePhotoFiles(files: PhotoFiles): Promise<void> {
  const options = await prettier.resolveConfig(photoFilesPath);
  await writeFile(
    photoFilesPath,
    await prettier.format(JSON.stringify(files), { ...options, filepath: photoFilesPath }),
  );
}
