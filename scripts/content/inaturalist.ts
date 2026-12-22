import { z } from 'zod';
import type { PhotoLicense } from '../../src/content/schema';

const apiUrl = 'https://api.inaturalist.org/v1/observations';
const openDataPhotoUrl =
  /^(https:\/\/inaturalist-open-data\.s3\.amazonaws\.com\/photos\/\d+\/)\w+(\.(?:jpg|jpeg|png))$/;

/** The iNaturalist licenses DuckDeck accepts (D-005). Everything else is rejected. */
const acceptedLicenses = new Map<string, PhotoLicense>([
  ['cc0', 'CC0-1.0'],
  ['cc-by', 'CC-BY-4.0'],
]);

// iNaturalist's IDs for the observation annotations "Sex" and "Life Stage".
const sexAnnotation = 9;
const sexValues = { female: 10, male: 11 } as const;
const lifeStageAnnotation = 1;
const lifeStageNames = new Map([
  [2, 'adult'],
  [8, 'juvenile'],
]);
const sexNames = new Map<number, string>([
  [sexValues.female, 'female'],
  [sexValues.male, 'male'],
]);

/** Only the fields used here; iNaturalist sends many more. */
const responseSchema = z.object({
  total_results: z.number(),
  results: z.array(
    z.object({
      id: z.int().positive(),
      quality_grade: z.string(),
      observed_on: z.string().nullish(),
      taxon: z.object({ id: z.int(), ancestor_ids: z.array(z.int()).default([]) }).nullish(),
      user: z.object({ login: z.string(), name: z.string().nullish() }),
      annotations: z
        .array(z.object({ controlled_attribute_id: z.int(), controlled_value_id: z.int() }))
        .default([]),
      photos: z.array(
        z.object({
          id: z.int().positive(),
          license_code: z.string().nullish(),
          attribution: z.string().nullish(),
          url: z.string().nullish(),
        }),
      ),
    }),
  ),
});

/** A photo that may be curated: its license is accepted, but no one has looked at it yet. */
export interface Candidate {
  taxon: string;
  photoId: number;
  sourceUrl: string;
  imageUrl: string;
  author: string;
  license: PhotoLicense;
  attribution: string;
  observedOn: string | null;
  /** What the observer or community marked, if anything. */
  sex: string | null;
  lifeStage: string | null;
}

export interface CandidateResult {
  /** Observations on iNaturalist that match the search, of which one page was read. */
  totalObservations: number;
  candidates: Candidate[];
  /** How many photos were rejected, by reason. */
  rejected: Record<string, number>;
}

export interface CandidateQuery {
  /** DuckDeck's taxon ID. */
  taxon: string;
  inaturalistTaxonId: number;
  /** Observations to read, up to 200. An observation can have several photos. */
  limit: number;
  order: 'votes' | 'random' | 'created_at';
  sex?: 'female' | 'male' | undefined;
  /** iNaturalist place ID. */
  place?: number | undefined;
}

export function buildObservationsUrl(query: CandidateQuery): string {
  const params = new URLSearchParams({
    taxon_id: String(query.inaturalistTaxonId),
    quality_grade: 'research',
    photo_license: [...acceptedLicenses.keys()].join(','),
    per_page: String(query.limit),
    order_by: query.order,
  });
  if (query.sex) {
    params.set('term_id', String(sexAnnotation));
    params.set('term_value_id', String(sexValues[query.sex]));
  }
  if (query.place !== undefined) params.set('place_id', String(query.place));
  return `${apiUrl}?${params.toString()}`;
}

/**
 * Picks usable photos out of an API response. The search already asks for accepted licenses, but it
 * matches whole observations, whose photos can each have a different license, so every photo is
 * checked again here.
 */
export function selectCandidates(
  response: unknown,
  query: Pick<CandidateQuery, 'taxon' | 'inaturalistTaxonId'>,
): CandidateResult {
  const { total_results, results } = responseSchema.parse(response);
  const candidates: Candidate[] = [];
  const rejected: Record<string, number> = {};
  const reject = (reason: string) => {
    rejected[reason] = (rejected[reason] ?? 0) + 1;
  };

  for (const observation of results) {
    const { taxon, user } = observation;
    const annotation = (attribute: number, names: ReadonlyMap<number, string>) => {
      const value = observation.annotations.find(
        (item) => item.controlled_attribute_id === attribute,
      )?.controlled_value_id;
      return value === undefined ? null : (names.get(value) ?? null);
    };

    for (const photo of observation.photos) {
      const license = acceptedLicenses.get(photo.license_code ?? '');
      const [, start, extension] = openDataPhotoUrl.exec(photo.url ?? '') ?? [];

      if (observation.quality_grade !== 'research') reject('not research grade');
      else if (
        taxon?.id !== query.inaturalistTaxonId &&
        !taxon?.ancestor_ids.includes(query.inaturalistTaxonId)
      )
        reject('different taxon');
      else if (!license) reject(`license: ${photo.license_code ?? 'all rights reserved'}`);
      else if (!photo.attribution) reject('no attribution');
      else if (!start || !extension) reject('not in the open data images');
      else {
        const author = user.name?.trim() ? user.name.trim() : user.login;
        candidates.push({
          taxon: query.taxon,
          photoId: photo.id,
          sourceUrl: `https://www.inaturalist.org/observations/${String(observation.id)}`,
          imageUrl: `${start}large${extension}`,
          author,
          license,
          // iNaturalist's text for CC0 photos leaves out the author, whom we credit anyway.
          attribution:
            license === 'CC0-1.0' ? `${author}, no rights reserved (CC0)` : photo.attribution,
          observedOn: observation.observed_on ?? null,
          sex: annotation(sexAnnotation, sexNames),
          lifeStage: annotation(lifeStageAnnotation, lifeStageNames),
        });
      }
    }
  }
  return { totalObservations: total_results, candidates, rejected };
}

export async function fetchCandidates(query: CandidateQuery): Promise<CandidateResult> {
  const response = await fetch(buildObservationsUrl(query), {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`iNaturalist answered ${String(response.status)} ${response.statusText}`);
  }
  return selectCandidates(await response.json(), query);
}
