import { createHash } from 'node:crypto';
import { z } from 'zod';
import { gbifImageOf, gbifPageOf } from '../../src/content/artsobservasjoner';
import { politeFetch } from './polite-fetch';

/* Reads photos of Artsobservasjoner from the Global Biodiversity Information Facility (D-117). */

const apiUrl = 'https://api.gbif.org/v1';
const dataset = 'b124e1e0-4755-430f-9eab-894f25a9b59c';
const pageSize = 300;

const detailsSchema = z.object({
  Activity: z.string().optional(),
  ValidationStatus: z.string().optional(),
});

/** Only the fields used here; GBIF sends many more. */
const observationSchema = z.object({
  key: z.int().positive(),
  eventDate: z.string().default(''),
  sex: z.string().default(''),
  lifeStage: z.string().default(''),
  recordedBy: z.string().default(''),
  occurrenceRemarks: z.string().default(''),
  identificationRemarks: z.string().default(''),
  identificationVerificationStatus: z.string().optional(),
  /** JSON in a text. */
  dynamicProperties: z
    .string()
    .default('{}')
    .transform((text): unknown => JSON.parse(text))
    .pipe(detailsSchema),
  media: z.array(
    z.object({
      identifier: z.string().optional(),
      license: z.string().optional(),
      rightsHolder: z.string().optional(),
    }),
  ),
});
type Observation = z.infer<typeof observationSchema>;

const responseSchema = z.object({
  endOfRecords: z.boolean(),
  results: z.array(observationSchema),
});

/** A photo that may be curated: its license is accepted, but no one has looked at it yet. */
export interface NorwegianCandidate {
  id: string;
  sourceUrl: string;
  imageUrl: string;
  author: string;
  license: 'CC-BY-4.0';
  attribution: string;
  /** Without one, the photo has to be held back. */
  validator?: string;
  /** What the observer says. The note can name another photographer or another species. */
  date: string;
  sex: string;
  age: string;
  activity: string;
  note: string;
}

const plain = (text: string) => text.replace(/\s+/g, ' ').trim();

/**
 * Who approved the species from the photo, or null when that says too little: when nobody is named,
 * when they went by something else than the photo, or when they saw the bird themselves.
 */
export function readValidator(observation: Observation, author: string): string | null {
  const { identificationRemarks, identificationVerificationStatus, recordedBy } = observation;
  const [, name = ''] = /^Validator: (.+)$/.exec(plain(identificationRemarks)) ?? [];
  const observers = [author, ...recordedBy.split('|').map(plain)];
  const isApproved =
    identificationVerificationStatus === 'validated' &&
    observation.dynamicProperties.ValidationStatus === 'Approved Media';
  return isApproved && name !== '' && !observers.includes(name) ? name : null;
}

/** Picks usable photos out of an API response, and counts the others by reason. */
export function selectNorwegianCandidates(
  response: unknown,
  taxon: string,
): { candidates: NorwegianCandidate[]; rejected: Record<string, number> } {
  const candidates: NorwegianCandidate[] = [];
  const rejected: Record<string, number> = {};
  const reject = (reason: string) => {
    rejected[reason] = (rejected[reason] ?? 0) + 1;
  };
  for (const observation of responseSchema.parse(response).results) {
    for (const { identifier, license = '', rightsHolder = '' } of observation.media) {
      const author = plain(rightsHolder);
      if (!/^https?:\/\/creativecommons\.org\/licenses\/by\/4\.0\/$/.test(license)) {
        reject(`license: ${license || 'none given'}`);
      } else if (!author) reject('no author');
      else if (!identifier) reject('no image');
      else {
        const hash = createHash('md5').update(identifier).digest('hex');
        const validator = readValidator(observation, author);
        candidates.push({
          id: `${taxon}-gbif-${String(observation.key)}-${hash.slice(0, 6)}`,
          sourceUrl: gbifPageOf(observation.key),
          imageUrl: gbifImageOf(observation.key, hash),
          author,
          license: 'CC-BY-4.0',
          attribution: `${author}, CC BY 4.0, via Artsobservasjoner`,
          ...(validator !== null && { validator }),
          date: observation.eventDate,
          sex: observation.sex,
          age: observation.lifeStage,
          activity: observation.dynamicProperties.Activity ?? '',
          note: plain(observation.occurrenceRemarks),
        });
      }
    }
  }
  return { candidates, rejected };
}

/** Every usable photo of a species. */
export async function fetchNorwegianCandidates(scientificName: string, taxon: string) {
  const query = new URLSearchParams({ name: scientificName, rank: 'SPECIES', strict: 'true' });
  const match = await politeFetch(`${apiUrl}/species/match?${query.toString()}`);
  const { usageKey } = z.object({ usageKey: z.int() }).parse(await match.json());
  const candidates: NorwegianCandidate[] = [];
  const rejected: Record<string, number> = {};
  for (let offset = 0, isLast = false; !isLast; offset += pageSize) {
    const page = new URLSearchParams({
      datasetKey: dataset,
      taxonKey: String(usageKey),
      mediaType: 'StillImage',
      limit: String(pageSize),
      offset: String(offset),
    });
    const response: unknown = await (
      await politeFetch(`${apiUrl}/occurrence/search?${page.toString()}`)
    ).json();
    const found = selectNorwegianCandidates(response, taxon);
    candidates.push(...found.candidates);
    for (const [reason, count] of Object.entries(found.rejected)) {
      rejected[reason] = (rejected[reason] ?? 0) + count;
    }
    isLast = responseSchema.parse(response).endOfRecords;
  }
  return { candidates, rejected };
}
