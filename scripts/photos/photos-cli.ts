import { mkdir, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { toPhotos } from '../../src/content/curation';
import { listHosted } from '../../src/review/uncertain';
import { loadContent } from '../content/load';
import { makeCopies } from './make-copies';
import {
  describeFile,
  findWithoutCopy,
  loadPhotoFiles,
  photoFolder,
  savePhotoFiles,
  tidyFiles,
} from './photo-files';

const { library, problems } = await loadContent();
if (problems.length > 0) {
  console.error(`The content has problems:\n${problems.join('\n')}`);
  process.exit(1);
}
const photos = listHosted(library.curations).flatMap(toPhotos);
const files = await loadPhotoFiles();
await mkdir(photoFolder, { recursive: true });
const waiting = findWithoutCopy(photos, files, new Set(await readdir(photoFolder)));
const failed = await makeCopies(waiting, async (photo, copy) => {
  const described = describeFile(photo, copy);
  await writeFile(path.join(photoFolder, described.file), copy);
  files[photo.id] = described;
});

const tidy = tidyFiles(photos, files);
await savePhotoFiles(tidy);
const copies = Object.values(tidy);
const megabytes = copies.reduce((sum, { bytes }) => sum + bytes, 0) / 1_000_000;
console.log(`Made ${String(waiting.length - failed.length)} copies.`);
console.log(`${String(copies.length)} photos take ${megabytes.toFixed(1)} MB.`);
if (failed.length > 0) {
  console.error(`These photos have no copy:\n${failed.join('\n')}`);
  process.exitCode = 1;
}
