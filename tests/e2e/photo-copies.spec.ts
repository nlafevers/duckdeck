import { expect, test } from '@playwright/test';
import { hashOf } from '../../scripts/photos/photo-files';
import { shrinkPhoto } from '../../scripts/photos/shrink';

test('a photo has the same smaller copy on every computer', async ({ page }) => {
  // Drawn here, because photos are never committed.
  const original = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(1500, 1000);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('The browser cannot draw');
    const image = context.createImageData(canvas.width, canvas.height);
    for (let index = 0; index < image.data.length; index += 4) {
      const pixel = index / 4;
      const x = pixel % canvas.width;
      const y = Math.floor(pixel / canvas.width);
      image.data[index] = (x * y) % 251;
      image.data[index + 1] = (x + 2 * y) % 256;
      image.data[index + 2] = Math.floor((x ^ y) / 6) % 256;
      image.data[index + 3] = 255;
    }
    context.putImageData(image, 0, 0);
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.9 });
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  });
  const copy = await shrinkPhoto(page, Uint8Array.from(original), 1024);
  // The recorded copies are made again when they are published. Only photos that have to be
  // converted to other colors may differ, by a few bytes.
  expect(hashOf(copy)).toBe('de424aca795d0a74b11b7460e9b05c781d01a88f8f664ce5766cb252621b0450');
  expect(copy.length).toBeLessThan(original.length);
});
