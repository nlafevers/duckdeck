import { z } from 'zod';
import {
  acceptedLicenses,
  countIdentifications,
  identificationSchema,
} from '../content/inaturalist';
import type { Taxon } from '../content/schema';
import type { Verdict } from './protocol';

/** What the service asks iNaturalist for. A whole observation can take two megabytes. */
export const observationFields =
  '(id:!t,quality_grade:!t,captive:!t,taxon:(id:!t,ancestor_ids:!t),user:(login:!t),' +
  'identifications:(current:!t,disagreement:!t,user:(login:!t),taxon:(id:!t,ancestor_ids:!t)),' +
  'photos:(id:!t,license_code:!t))';

export const observationsSchema = z.object({
  results: z.array(
    z.object({
      quality_grade: z.string(),
      captive: z.boolean().nullish(),
      taxon: z.object({ id: z.int(), ancestor_ids: z.array(z.int()).default([]) }).nullish(),
      user: z.object({ login: z.string() }),
      identifications: z.array(identificationSchema).default([]),
      photos: z.array(z.object({ license_code: z.string().nullish() })).default([]),
    }),
  ),
});

/** Whether DuckDeck can use the photos of an observation. `answer` is what iNaturalist sent. */
export function judgeObservation(
  answer: unknown,
  taxa: readonly Pick<Taxon, 'id' | 'inaturalistTaxonId'>[],
): Verdict {
  const [observation] = observationsSchema.parse(answer).results;
  if (!observation) return { result: 'missing' };
  const { quality_grade, captive, taxon, photos } = observation;
  if (captive || quality_grade === 'casual') return { result: 'casual' };

  const named = new Set(taxon ? [taxon.id, ...taxon.ancestor_ids] : []);
  const bird = taxa.find(({ inaturalistTaxonId: id }) => id !== null && named.has(id));
  if (!bird?.inaturalistTaxonId) return { result: 'other-bird' };

  const usable = photos.filter(({ license_code }) => acceptedLicenses.has(license_code ?? ''));
  if (usable.length === 0) return { result: 'license' };
  const { agreeing } = countIdentifications(observation, bird.inaturalistTaxonId);
  return { result: 'shared', taxon: bird.id, photos: usable.length, agreeing };
}
