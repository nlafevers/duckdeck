/*
 * Photos from Artsobservasjoner, Norway's portal for observations of nature. The Global Biodiversity
 * Information Facility (GBIF) passes them on (D-117).
 */

/** The page of an observation at GBIF, which shows its photos with their licenses. */
export function gbifPageOf(observation: number): string {
  return `https://www.gbif.org/occurrence/${String(observation)}`;
}

/** Where GBIF keeps a copy of a photo. `hash` is the MD5 hash of the photo's own address. */
export function gbifImageOf(observation: number, hash: string): string {
  return `https://api.gbif.org/v1/image/cache/occurrence/${String(observation)}/media/${hash}`;
}

/** Whether an image belongs to the observation on a page, so that its credits are about it. */
export function isGbifImageOf(imageUrl: string, sourceUrl: string): boolean {
  const [observation] = /\d+$/.exec(sourceUrl) ?? [];
  return observation !== undefined && imageUrl.includes(`/occurrence/${observation}/media/`);
}
