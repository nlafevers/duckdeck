import type { PhotoFile, PhotoFiles } from '../../src/content/photo-files';

/** What the storage lists: the name and size of each file. */
export type StoredFiles = ReadonlyMap<string, number>;

/** The largest difference in size between two copies of the same photo, as a share. */
const tolerance = 0.01;

/**
 * Whether a file has the size of the recorded copy. Processors round a little differently when a
 * photo has to be converted to a browser's usual colors. Its copy can then differ from the recorded
 * one by a few bytes, although nobody could see it.
 */
export function hasSizeOf({ bytes }: PhotoFile, size: number): boolean {
  return Math.abs(size - bytes) <= bytes * tolerance;
}

/** The photos whose copy is not in the storage yet, or only a part of it. */
export function findUnpublished(files: PhotoFiles, stored: StoredFiles): string[] {
  return Object.entries(files)
    .filter(([, copy]) => !hasSizeOf(copy, stored.get(copy.file) ?? 0))
    .map(([id]) => id);
}

/** Why players cannot use a photo from the photo site, or null when they can. */
export function findProblem(
  copy: PhotoFile,
  { status, headers }: Pick<Response, 'status' | 'headers'>,
  app: string,
): string | null {
  if (status !== 200) return `HTTP ${String(status)}`;
  const size = headers.get('content-length');
  if (size !== null && !hasSizeOf(copy, Number(size))) {
    return `has ${size} bytes, not ${String(copy.bytes)}`;
  }
  // Without this header, the app can show photos but not save them for playing offline.
  const allowed = headers.get('access-control-allow-origin');
  if (allowed !== '*' && allowed !== app) return `cannot be saved by ${app} (CORS)`;
  return null;
}
