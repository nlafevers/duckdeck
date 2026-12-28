import { describe, expect, it } from 'vitest';
import { makeCuratedPhoto } from '../../src/content/fixtures';
import type { Photo } from '../../src/content/schema';
import { listHosted } from '../../src/review/uncertain';
import { loadContent } from '../content/load';
import { toPhotos } from '../../src/content/curation';
import { describeFile, findWithoutCopy, loadPhotoFiles, tidyFiles } from './photo-files';

function makePhoto(number: number): Photo {
  const [photo] = toPhotos({ taxon: 'mallard', photos: [makeCuratedPhoto(number)] });
  if (!photo) throw new Error('No photo was made');
  return photo;
}

const photo = makePhoto(1);
const copy = describeFile(photo, new Uint8Array([1, 2, 3]));

describe('describeFile', () => {
  it('gives a changed photo another name, so that no old copy is taken for it', () => {
    expect(copy.file).toMatch(/^inat-1-[0-9a-f]{8}\.webp$/);
    expect(copy.bytes).toBe(3);
    expect(describeFile(photo, new Uint8Array([1, 2, 4])).file).not.toBe(copy.file);
  });
});

describe('findWithoutCopy', () => {
  const files = { [photo.id]: copy };

  it('leaves out photos whose copy is here', () => {
    expect(findWithoutCopy([photo, makePhoto(2)], files, new Set([copy.file]))).toEqual([
      makePhoto(2),
    ]);
  });

  it('finds photos whose copy is missing here, or was made from another original', () => {
    expect(findWithoutCopy([photo], files, new Set())).toEqual([photo]);
    const replaced = { ...photo, imageUrl: photo.imageUrl.replace('/1/', '/9/') };
    expect(findWithoutCopy([replaced], files, new Set([copy.file]))).toEqual([replaced]);
  });
});

describe('tidyFiles', () => {
  it('sorts by photo, and drops photos that left the packs', () => {
    const files = { b: copy, a: copy, gone: copy };
    const tidy = tidyFiles(
      [
        { ...photo, id: 'b' },
        { ...photo, id: 'a' },
      ],
      files,
    );
    expect(Object.keys(tidy)).toEqual(['a', 'b']);
  });
});

it('has a recorded copy of every photo in the packs and of the uncertain ones, and no others', async () => {
  const { library } = await loadContent();
  const photos = listHosted(library.curations).flatMap(toPhotos);
  const files = await loadPhotoFiles();
  const present = new Set(Object.values(files).map(({ file }) => file));
  expect(findWithoutCopy(photos, files, present).map(({ id }) => id)).toEqual([]);
  expect(Object.keys(files)).toHaveLength(photos.length);
  expect(present.size).toBe(photos.length);
});
