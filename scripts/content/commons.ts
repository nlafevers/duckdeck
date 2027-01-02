import { setTimeout as wait } from 'node:timers/promises';
import { z } from 'zod';
import { toCommonsImageUrl } from '../../src/content/commons';
import { photoLicenseSchema, type PhotoLicense } from '../../src/content/schema';
import { politeFetch } from './polite-fetch';

/* Reads the credits of photos on Wikimedia Commons (D-111). */

const apiUrl = 'https://commons.wikimedia.org/w/api.php';

const textValue = z.object({ value: z.union([z.string(), z.number()]).transform(String) });

/** Only the fields used here; Commons sends many more. */
const responseSchema = z.object({
  continue: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
  query: z
    .object({
      pages: z.array(
        z.object({
          pageid: z.int().positive(),
          title: z.string(),
          imageinfo: z
            .array(
              z.object({
                url: z.string(),
                descriptionurl: z.string(),
                mime: z.string(),
                width: z.int(),
                height: z.int(),
                extmetadata: z
                  .object({
                    Artist: textValue,
                    Categories: textValue,
                    Credit: textValue,
                    DateTimeOriginal: textValue,
                    ImageDescription: textValue,
                    License: textValue,
                    LicenseShortName: textValue,
                  })
                  .partial(),
              }),
            )
            .default([]),
        }),
      ),
    })
    .default({ pages: [] }),
});

/** A photo that may be curated: its license is accepted, but no one has looked at it yet. */
export interface CommonsCandidate {
  id: string;
  sourceUrl: string;
  imageUrl: string;
  author: string;
  license: PhotoLicense;
  attribution: string;
  /** What the page says. Whether an agency published the photo has to be read from it. */
  credit: string;
  description: string;
  date: string;
  categories: string;
}

/** Text from a page, which can hold links and other markup. */
export function toPlainText(html: string): string {
  const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ' };
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&(\w+);/g, (whole, name: string) => entities[name] ?? whole)
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * The license that Commons names, such as "cc-by-2.0", or null when it is not accepted (D-005).
 * Share-alike licenses and those written for one country, such as "cc-by-3.0-de", are not.
 */
export function readLicense(code: string, name: string): PhotoLicense | null {
  if (code === 'cc0') return 'CC0-1.0';
  if (/^pd\b/.test(code) && name === 'Public domain') return 'public-domain';
  const [, version] = /^cc-by-(\d\.\d)$/.exec(code) ?? [];
  const parsed = photoLicenseSchema.safeParse(`CC-BY-${version ?? ''}`);
  return parsed.success ? parsed.data : null;
}

const licenseWords = (license: PhotoLicense) =>
  license === 'public-domain'
    ? 'public domain'
    : license.replace('CC0-', 'CC0 ').replace('CC-BY-', 'CC BY ');

/** Picks usable photos out of an API response, and counts the others by reason. */
export function selectCommonsCandidates(
  response: unknown,
  taxon: string,
): { candidates: CommonsCandidate[]; rejected: Record<string, number> } {
  const candidates: CommonsCandidate[] = [];
  const rejected: Record<string, number> = {};
  const reject = (reason: string) => {
    rejected[reason] = (rejected[reason] ?? 0) + 1;
  };
  for (const { pageid, imageinfo } of responseSchema.parse(response).query.pages) {
    const [info] = imageinfo;
    if (!info) continue;
    const read = (key: keyof typeof info.extmetadata) =>
      toPlainText(info.extmetadata[key]?.value ?? '');
    const license = readLicense(read('License'), read('LicenseShortName'));
    const author = read('Artist');
    const imageUrl = toCommonsImageUrl(info.url, info.width);
    if (!['image/jpeg', 'image/png'].includes(info.mime)) reject(`file type: ${info.mime}`);
    else if (!license) reject(`license: ${read('LicenseShortName') || 'none given'}`);
    else if (!author) reject('no author');
    else if (!imageUrl) reject('too small');
    else {
      candidates.push({
        id: `${taxon}-commons-${String(pageid)}`,
        sourceUrl: info.descriptionurl,
        imageUrl,
        author,
        license,
        attribution: `${author}, ${licenseWords(license)}, via Wikimedia Commons`,
        credit: read('Credit'),
        description: read('ImageDescription'),
        date: read('DateTimeOriginal'),
        categories: read('Categories'),
      });
    }
  }
  return { candidates, rejected };
}

/** Every usable photo that is directly in a category, such as "Somateria fischeri". */
export async function fetchCommonsCategory(category: string, taxon: string) {
  const candidates: CommonsCandidate[] = [];
  const rejected: Record<string, number> = {};
  let next: Record<string, string | number> | undefined = {};
  while (next) {
    const query = new URLSearchParams({
      action: 'query',
      format: 'json',
      formatversion: '2',
      generator: 'categorymembers',
      gcmtitle: `Category:${category}`,
      gcmtype: 'file',
      gcmlimit: '100',
      prop: 'imageinfo',
      iiprop: 'url|size|mime|extmetadata',
      ...Object.fromEntries(Object.entries(next).map(([key, value]) => [key, String(value)])),
    });
    const response: unknown = await (await politeFetch(`${apiUrl}?${query.toString()}`)).json();
    const found = selectCommonsCandidates(response, taxon);
    candidates.push(...found.candidates);
    for (const [reason, count] of Object.entries(found.rejected)) {
      rejected[reason] = (rejected[reason] ?? 0) + count;
    }
    next = responseSchema.parse(response).continue;
    if (next) await wait(5000);
  }
  return { candidates, rejected };
}
