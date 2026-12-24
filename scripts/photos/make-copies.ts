import { chromium } from '@playwright/test';
import type { Photo } from '../../src/content/schema';
import { longestSide } from './photo-files';
import { shrinkPhoto } from './shrink';

const parallel = 4;

/** Makes smaller copies of photos, several at a time. Returns what went wrong, by photo. */
export async function makeCopies(
  photos: readonly Photo[],
  onCopy: (photo: Photo, copy: Buffer) => Promise<void>,
): Promise<string[]> {
  if (photos.length === 0) return [];
  const waiting = [...photos];
  const failed: string[] = [];
  const browser = await chromium.launch();

  async function work(): Promise<void> {
    const page = await browser.newPage();
    for (let photo = waiting.shift(); photo; photo = waiting.shift()) {
      try {
        const response = await fetch(photo.imageUrl);
        if (!response.ok) throw new Error(`HTTP ${String(response.status)}`);
        const original = new Uint8Array(await response.arrayBuffer());
        await onCopy(photo, await shrinkPhoto(page, original, longestSide));
      } catch (error) {
        failed.push(`${photo.id}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }

  try {
    await Promise.all(Array.from({ length: parallel }, work));
  } finally {
    await browser.close();
  }
  return failed;
}
