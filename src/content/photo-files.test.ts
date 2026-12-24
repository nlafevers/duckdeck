import { describe, expect, it } from 'vitest';
import { makePlayableManifest } from './fixtures';
import { findPhotosWithoutCopy, hostPhotos, type PhotoFiles } from './photo-files';
import { packManifestSchema } from './schema';

const manifest = makePlayableManifest();
const files: PhotoFiles = Object.fromEntries(
  manifest.photos.map(({ id, imageUrl }) => [
    id,
    { file: `${id}-0123abcd.webp`, bytes: 60_000, sha256: '0'.repeat(64), original: imageUrl },
  ]),
);
const site = 'https://photos.example.org/';

describe('hostPhotos', () => {
  it('uses the copies and their sizes, and keeps the credit', () => {
    const hosted = hostPhotos(manifest, files, site);
    expect(() => packManifestSchema.parse(hosted)).not.toThrow();
    const [before] = manifest.photos;
    expect(hosted.photos[0]).toEqual({
      ...before,
      imageUrl: `${site}${before?.id ?? ''}-0123abcd.webp`,
      bytes: 60_000,
    });
  });

  it('refuses photos without a copy of the same original', () => {
    const [{ id, imageUrl } = { id: '', imageUrl: '' }] = manifest.photos;
    const old = { ...files, [id]: { ...files[id], original: `${imageUrl}?old` } } as PhotoFiles;
    expect(findPhotosWithoutCopy(manifest, files)).toEqual([]);
    expect(findPhotosWithoutCopy(manifest, old)).toEqual([id]);
    expect(() => hostPhotos(manifest, old, site)).toThrow('has no copy');
  });
});
