import { mkdir, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { listReleased, toPhotos } from '../../src/content/curation';
import { loadContent } from '../content/load';
import {
  describeFile,
  findWithoutCopy,
  loadPhotoFiles,
  longestSide,
  photoFolder,
  savePhotoFiles,
  tidyFiles,
} from './photo-files';
import { shrinkPhoto } from './shrink';

const { library, problems } = await loadContent();
if (problems.length > 0) {
  console.error(`The content has problems:\n${problems.join('\n')}`);
  process.exit(1);
}
const photos = listReleased(library.curations).flatMap(toPhotos);
const files = await loadPhotoFiles();
await mkdir(photoFolder, { recursive: true });
const waiting = findWithoutCopy(photos, files, new Set(await readdir(photoFolder)));
const failed: string[] = [];

/** Takes photos from the list until it is empty. */
async function work(browser: Awaited<ReturnType<typeof chromium.launch>>): Promise<void> {
  const page = await browser.newPage();
  for (let photo = waiting.shift(); photo; photo = waiting.shift()) {
    try {
      const response = await fetch(photo.imageUrl);
      if (!response.ok) throw new Error(`HTTP ${String(response.status)}`);
      const original = new Uint8Array(await response.arrayBuffer());
      const copy = await shrinkPhoto(page, original, longestSide);
      const described = describeFile(photo, copy);
      await writeFile(path.join(photoFolder, described.file), copy);
      files[photo.id] = described;
    } catch (error) {
      failed.push(`${photo.id}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

const count = waiting.length;
if (count > 0) {
  const browser = await chromium.launch();
  await Promise.all(Array.from({ length: 4 }, () => work(browser)));
  await browser.close();
}

const tidy = tidyFiles(photos, files);
await savePhotoFiles(tidy);
const copies = Object.values(tidy);
const megabytes = copies.reduce((sum, { bytes }) => sum + bytes, 0) / 1_000_000;
console.log(`Made ${String(count - failed.length)} copies.`);
console.log(`${String(copies.length)} photos take ${megabytes.toFixed(1)} MB.`);
if (failed.length > 0) {
  console.error(`These photos have no copy:\n${failed.join('\n')}`);
  process.exitCode = 1;
}
