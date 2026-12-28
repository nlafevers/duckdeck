import { setTimeout as wait } from 'node:timers/promises';
import { z } from 'zod';
import {
  acceptedLicenses,
  countIdentifications,
  identificationSchema,
  sourceUrlOf,
  type Identified,
} from '../../src/content/inaturalist';
import { otherForm, type PhotoLicense, type Taxon } from '../../src/content/schema';

const apiUrl = 'https://api.inaturalist.org/v1/observations';
const openDataPhotoUrl =
  /^(https:\/\/inaturalist-open-data\.s3\.amazonaws\.com\/photos\/\d+\/)\w+(\.(?:jpg|JPG|jpeg|png))$/;

// iNaturalist's IDs for the observation annotations "Sex" and "Life Stage".
const sexAnnotation = 9;
const sexValues = { female: 10, male: 11 } as const;
const lifeStageAnnotation = 1;
const lifeStageValues = { adult: 2, juvenile: 8 } as const;
const lifeStageNames = new Map<number, string>([
  [lifeStageValues.adult, 'adult'],
  [lifeStageValues.juvenile, 'juvenile'],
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
      identifications: z.array(identificationSchema).default([]),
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

type Observation = z.infer<typeof responseSchema>['results'][number];

/**
 * How many people besides the observer name the form that a photo is tagged with, and how many name
 * another form or a cross between two (D-077). Someone who only names the species does neither,
 * unless they say that the form is wrong.
 */
export function countFormIdentifications(
  { user, identifications }: Identified,
  { forms, inaturalistTaxonId }: Pick<Taxon, 'forms' | 'inaturalistTaxonId'>,
  form: string,
): { agreeing: number; disagreeing: number } {
  const others = identifications.filter((id) => id.current && id.user.login !== user.login);
  const named = others.flatMap(({ taxon, disagreement }) => {
    if (taxon.id === inaturalistTaxonId || !taxon.ancestor_ids.includes(inaturalistTaxonId ?? 0)) {
      return disagreement ? [null] : [];
    }
    if (taxon.rank === 'infrahybrid') return [null];
    const listed = forms?.listed.find(
      ({ inaturalistTaxonId: id }) => taxon.id === id || taxon.ancestor_ids.includes(id),
    );
    return [listed?.id ?? otherForm];
  });
  const agreeing = named.filter((name) => name === form).length;
  return { agreeing, disagreeing: named.length - agreeing };
}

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
  /** People besides the observer who name the species, and who name something else. */
  identifications: { agreeing: number; disagreeing: number };
  /** What the observer or community marked, if anything. */
  sex: string | null;
  lifeStage: string | null;
}

export interface CandidateResult {
  /** Observations on iNaturalist that match the search, of which only some were read. */
  totalObservations: number;
  candidates: Candidate[];
  /** How many photos were rejected, by reason. */
  rejected: Record<string, number>;
}

export interface CandidateQuery {
  /** DuckDeck's taxon ID. */
  taxon: string;
  inaturalistTaxonId: number;
  /** Observations to read on each page, up to 200. An observation can have several photos. */
  limit: number;
  /** Which page to read, starting from 1. */
  page?: number | undefined;
  order: 'votes' | 'random' | 'created_at';
  sex?: 'female' | 'male' | undefined;
  /** iNaturalist's search takes one mark at a time, so it cannot be combined with the sex. */
  stage?: 'adult' | 'juvenile' | undefined;
  /** Months in which the bird was seen, from 1 to 12. */
  months?: readonly number[] | undefined;
  /** A word in the photographer's notes, tags, or place, such as "flight". */
  text?: string | undefined;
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
  } else if (query.stage) {
    params.set('term_id', String(lifeStageAnnotation));
    params.set('term_value_id', String(lifeStageValues[query.stage]));
  }
  if (query.page !== undefined && query.page > 1) params.set('page', String(query.page));
  if (query.months) params.set('month', query.months.join(','));
  if (query.text !== undefined) params.set('q', query.text);
  if (query.place !== undefined) params.set('place_id', String(query.place));
  return `${apiUrl}?${params.toString()}`;
}

/**
 * Picks usable photos out of an API response. The search already asks for accepted licenses, but it
 * matches whole observations, whose photos can each have a different license, so every photo is
 * checked again here. Photos that are already in the content are left out.
 */
export function selectCandidates(
  response: unknown,
  query: Pick<CandidateQuery, 'taxon' | 'inaturalistTaxonId'>,
  known: ReadonlySet<number> = new Set(),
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
      else if (known.has(photo.id)) reject('already in the content');
      else if (!photo.attribution) reject('no attribution');
      else if (!start || !extension) reject('not in the open data images');
      else {
        const author = user.name?.trim() ? user.name.trim() : user.login;
        candidates.push({
          taxon: query.taxon,
          photoId: photo.id,
          sourceUrl: sourceUrlOf(observation.id),
          imageUrl: `${start}large${extension}`,
          author,
          license,
          // iNaturalist's text for CC0 photos leaves out the author, whom we credit anyway.
          attribution:
            license === 'CC0-1.0' ? `${author}, no rights reserved (CC0)` : photo.attribution,
          identifications: countIdentifications(observation, query.inaturalistTaxonId),
          observedOn: observation.observed_on ?? null,
          sex: annotation(sexAnnotation, sexNames),
          lifeStage: annotation(lifeStageAnnotation, lifeStageNames),
        });
      }
    }
  }
  return { totalObservations: total_results, candidates, rejected };
}

/** The most observations that iNaturalist sends at once. */
const pageSize = 200;

/** Reads observations by ID, as far as they still exist. */
export async function fetchObservations(ids: readonly number[]): Promise<Map<number, Observation>> {
  const observations = new Map<number, Observation>();
  for (let start = 0; start < ids.length; start += pageSize) {
    // iNaturalist asks for no more than about one request per second.
    if (start > 0) await wait(1000);
    const page = ids.slice(start, start + pageSize);
    const { results } = responseSchema.parse(
      await fetchJson(`${apiUrl}?id=${page.join(',')}&per_page=${String(pageSize)}`),
    );
    for (const observation of results) observations.set(observation.id, observation);
  }
  return observations;
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) {
    throw new Error(`iNaturalist answered ${String(response.status)} ${response.statusText}`);
  }
  return response.json();
}

/**
 * Searches iNaturalist, page after page. Photos that are already in the content, by the number in
 * their image URL, are left out.
 */
export async function fetchCandidates(
  query: CandidateQuery,
  pages = 1,
  known: ReadonlySet<number> = new Set(),
): Promise<CandidateResult> {
  const result: CandidateResult = { totalObservations: 0, candidates: [], rejected: {} };
  for (let page = query.page ?? 1; page < (query.page ?? 1) + pages; page += 1) {
    const url = buildObservationsUrl({ ...query, page });
    const found = selectCandidates(await fetchJson(url), query, known);
    result.totalObservations = found.totalObservations;
    result.candidates.push(...found.candidates);
    for (const [reason, count] of Object.entries(found.rejected)) {
      result.rejected[reason] = (result.rejected[reason] ?? 0) + count;
    }
    // iNaturalist asks for no more than about one request per second.
    await wait(1000);
    if (page * query.limit >= found.totalObservations) break;
  }
  return result;
}
