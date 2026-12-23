import type { Page } from '@playwright/test';

/** Higher values look the same on the birds, and lower ones start to blur feathers. */
const quality = 0.8;

/**
 * Makes a smaller WebP copy of a photo, upright and without the camera's data, such as where it was
 * taken. A browser does the work, so that no library for images is needed.
 */
export async function shrinkPhoto(
  page: Page,
  original: Uint8Array,
  longestSide: number,
): Promise<Buffer> {
  const copy = await page.evaluate(
    async ([data, longest, webpQuality]) => {
      const bytes = Uint8Array.from(atob(data), (character) => character.charCodeAt(0));
      const image = await createImageBitmap(new Blob([bytes]), { imageOrientation: 'from-image' });
      const scale = Math.min(1, longest / Math.max(image.width, image.height));
      const canvas = new OffscreenCanvas(
        Math.round(image.width * scale),
        Math.round(image.height * scale),
      );
      const context = canvas.getContext('2d');
      if (!context) throw new Error('The browser cannot draw');
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await canvas.convertToBlob({ type: 'image/webp', quality: webpQuality });
      if (blob.type !== 'image/webp') throw new Error('The browser cannot write WebP');
      const result = new Uint8Array(await blob.arrayBuffer());
      return btoa(Array.from(result, (byte) => String.fromCharCode(byte)).join(''));
    },
    [Buffer.from(original).toString('base64'), longestSide, quality] as const,
  );
  return Buffer.from(copy, 'base64');
}
