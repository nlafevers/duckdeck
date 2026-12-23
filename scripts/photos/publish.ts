import type { PhotoFile, PhotoFiles } from '../../src/content/photo-files';

/** What the storage lists: the name and size of each file. */
export type StoredFiles = ReadonlyMap<string, number>;

/** The photos whose copy is not in the storage yet, or only a part of it. */
export function findUnpublished(files: PhotoFiles, stored: StoredFiles): string[] {
  return Object.entries(files)
    .filter(([, { file, bytes }]) => stored.get(file) !== bytes)
    .map(([id]) => id);
}

/** Why players cannot use a photo from the photo site, or null when they can. */
export function findProblem(
  { bytes }: PhotoFile,
  { status, headers }: Pick<Response, 'status' | 'headers'>,
  app: string,
): string | null {
  if (status !== 200) return `HTTP ${String(status)}`;
  const size = headers.get('content-length');
  if (size !== null && Number(size) !== bytes) return `has ${size} bytes, not ${String(bytes)}`;
  // Without this header, the app can show photos but not save them for playing offline.
  const allowed = headers.get('access-control-allow-origin');
  if (allowed !== '*' && allowed !== app) return `cannot be saved by ${app} (CORS)`;
  return null;
}
