/* Photos from Wikimedia Commons (D-111). */

/**
 * Widths in which Commons offers every file that is wider. Its original files can have 20 MB, and
 * programs that load a few of them have to wait for ten minutes.
 */
const widths = [1280, 960, 500, 330] as const;

/** The address of a file in the largest width that DuckDeck uses, or null when it is too small. */
export function toCommonsImageUrl(originalUrl: string, originalWidth: number): string | null {
  const width = widths.find((offered) => offered < originalWidth);
  if (!width) return null;
  const url = originalUrl.replace(/\?.*$/, '');
  const name = url.split('/').at(-1) ?? '';
  return `${url.replace('/commons/', '/commons/thumb/')}/${String(width)}px-${name}`;
}

/** The name of a file on Commons, from the address of its page or of the image. */
function readFileName(url: string): string {
  const parts = new URL(url).pathname.split('/');
  // The address of a smaller image has the name of the file, and then the name of that image.
  const name = parts.at(parts.includes('thumb') ? -2 : -1) ?? '';
  return decodeURIComponent(name.replace(/^File:/, ''));
}

/** Whether an image is the one on a page, so that the page's credits and license are about it. */
export function isCommonsFileOf(imageUrl: string, sourceUrl: string): boolean {
  return readFileName(imageUrl) === readFileName(sourceUrl);
}
