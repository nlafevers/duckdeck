import { categoriesOf } from '../progress/journal';
import { findDuplicates } from './duplicates';
import type { PhotoSearches, Taxon } from './schema';

/**
 * Mistakes in the record of where photos were looked for. A gap may stay in the record after the
 * photos were found, so that adding or holding back a photo never makes the content invalid.
 */
export function findPhotoSearchProblems(
  { searches, gaps }: PhotoSearches,
  taxa: readonly Taxon[],
): string[] {
  const byId = new Map(taxa.map((taxon) => [taxon.id, taxon]));
  const searchIds = new Set(searches.map(({ id }) => id));
  return [
    ...findDuplicates(searches.map(({ id }) => id)).map(
      (id) => `Photo search ${String(id)} is listed twice`,
    ),
    ...findDuplicates(gaps.map(({ taxon, kind }) => `${kind} photos of ${taxon}`)).map(
      (gap) => `Photo searches: ${String(gap)} are listed twice`,
    ),
    ...gaps.flatMap(({ taxon: taxonId, kind, searches: used }) => {
      const label = `Photo searches for ${kind} photos of ${taxonId}`;
      const taxon = byId.get(taxonId);
      return [
        ...(taxon ? [] : [`${label}: the taxon does not exist`]),
        ...(taxon && !categoriesOf(taxon).includes(kind)
          ? [`${label}: players do not have to know that kind`]
          : []),
        ...used
          .filter((id) => !searchIds.has(id))
          .map((id) => `${label}: search ${id} does not exist`),
      ];
    }),
  ];
}

/** The day when photos of a kind were last looked for, or null when nobody has. */
export function findLastSearch(
  { searches, gaps }: PhotoSearches,
  taxon: string,
  kind: PhotoSearches['gaps'][number]['kind'],
): string | null {
  const used = gaps.find((gap) => gap.taxon === taxon && gap.kind === kind)?.searches ?? [];
  const dates = searches.filter(({ id }) => used.includes(id)).map(({ date }) => date);
  return dates.sort().at(-1) ?? null;
}
