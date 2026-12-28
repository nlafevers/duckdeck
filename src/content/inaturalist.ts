import { z } from 'zod';
import type { PhotoLicense } from './schema';

/* What DuckDeck reads from iNaturalist, in the commands for photos and in the results service. */

/** The iNaturalist licenses DuckDeck accepts (D-005). Everything else is rejected. */
export const acceptedLicenses: ReadonlyMap<string, PhotoLicense> = new Map([
  ['cc0', 'CC0-1.0'],
  ['cc-by', 'CC-BY-4.0'],
]);

export const identificationSchema = z.object({
  current: z.boolean(),
  user: z.object({ login: z.string() }),
  taxon: z.object({
    id: z.int(),
    ancestor_ids: z.array(z.int()).default([]),
    rank: z.string().optional(),
  }),
  disagreement: z.boolean().nullish(),
});
type Identification = z.infer<typeof identificationSchema>;

export interface Identified {
  user: { login: string };
  identifications: readonly Identification[];
}

export function sourceUrlOf(observation: number): string {
  return `https://www.inaturalist.org/observations/${String(observation)}`;
}

/**
 * How many people besides the observer name the species, and how many name something else. Someone
 * who only names the genus or family does neither, unless they say that the species is wrong.
 */
export function countIdentifications(
  { user, identifications }: Identified,
  inaturalistTaxonId: number,
): { agreeing: number; disagreeing: number } {
  const others = identifications.filter((id) => id.current && id.user.login !== user.login);
  const names = ({ taxon }: Identification) =>
    taxon.id === inaturalistTaxonId || taxon.ancestor_ids.includes(inaturalistTaxonId);
  return {
    agreeing: others.filter(names).length,
    disagreeing: others.filter((id) => !names(id) && !isBroader(id, others.find(names))).length,
  };
}

/** Whether someone only named a larger group that the species belongs to. */
function isBroader(
  { taxon, disagreement }: Identification,
  species: Identification | undefined,
): boolean {
  return !disagreement && (species?.taxon.ancestor_ids.includes(taxon.id) ?? false);
}
