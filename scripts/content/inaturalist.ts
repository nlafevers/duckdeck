import { setTimeout as wait } from 'node:timers/promises';
import { z } from 'zod';
import { otherForm, type PhotoLicense, type Taxon } from '../../src/content/schema';

const apiUrl = 'https://api.inaturalist.org/v1/observations';
const openDataPhotoUrl =
  /^(https:\/\/inaturalist-open-data\.s3\.amazonaws\.com\/photos\/\d+\/)\w+(\.(?:jpg|JPG|jpeg|png))$/;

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
      identifications: z
        .array(
          z.object({
            current: z.boolean(),
            user: z.object({ login: z.string() }),
            taxon: z.object({
              id: z.int(),
              ancestor_ids: z.array(z.int()).default([]),
              rank: z.string().optional(),
            }),
            disagreement: z.boolean().nullish(),
          }),
        )
        .default([]),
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
 * How many people besides the observer name the species, and how many name something else. Someone
 * who only names the genus or family does neither, unless they say that the species is wrong.
 */
export function countIdentifications(
  { user, identifications }: Pick<Observation, 'user' | 'identifications'>,
  inaturalistTaxonId: number,
): { agreeing: number; disagreeing: number } {
  const others = identifications.filter((id) => id.current && id.user.login !== user.login);
  const names = ({ taxon }: (typeof others)[number]) =>
    taxon.id === inaturalistTaxonId || taxon.ancestor_ids.includes(inaturalistTaxonId);
  return {
    agreeing: others.filter(names).length,
    disagreeing: others.filter((id) => !names(id) && !isBroader(id, others.find(names))).length,
  };
}

/**
 * How many people besides the observer name the form that a photo is tagged with, and how many name
 * another form or a cross between two (D-077). Someone who only names the species does neither,
 * unless they say that the form is wrong.
 */
export function countFormIdentifications(
  { user, identifications }: Pick<Observation, 'user' | 'identifications'>,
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

/** Whether someone only named a larger group that the species belongs to. */
function isBroader(
  { taxon, disagreement }: Observation['identifications'][number],
  species: Observation['identifications'][number] | undefined,
): boolean {
  return !disagreement && (species?.taxon.ancestor_ids.includes(taxon.id) ?? false);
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

export async function fetchCandidates(query: CandidateQuery): Promise<CandidateResult> {
  return selectCandidates(await fetchJson(buildObservationsUrl(query)), query);
}
