import type { Pack, PackManifest, Region } from '../content/schema';

/** What rounds draw from. Flyways and packs are listed by ID. */
export interface Filters {
  flyways: string[];
  packs: string[];
  /** Whether wrong answers may include look-alikes from flyways that are not selected (D-027). */
  distantLookAlikes: boolean;
}

export interface FilterOptions {
  flyways: Region[];
  packs: Pack[];
}

/** Everything the player can choose from, given the packs that are loaded. */
export function listFilterOptions(manifests: readonly PackManifest[]): FilterOptions {
  const regions = manifests.flatMap(({ regionSets }) => regionSets).flatMap((set) => set.regions);
  const flyways = new Map(
    regions.filter(({ kind }) => kind === 'flyway').map((region) => [region.id, region]),
  );
  return { flyways: [...flyways.values()], packs: manifests.map(({ pack }) => pack) };
}

/** Selects everything. */
export function selectAll({ flyways, packs }: FilterOptions): Filters {
  const listIds = (options: readonly { id: string }[]) => options.map(({ id }) => id);
  return { flyways: listIds(flyways), packs: listIds(packs), distantLookAlikes: false };
}

/** The pack that new players start with. They turn on the others themselves (D-078). */
export const corePack = 'ducks-and-coots';

/**
 * Turns the saved choices into ones that work with the current options. Choices that no longer
 * exist are dropped. When none are left, everything is selected. New players get every flyway and
 * the core pack.
 */
export function resolveFilters(options: FilterOptions, saved: Filters | null): Filters {
  function resolve(available: readonly { id: string }[], chosen: readonly string[] = []) {
    const ids = available.map(({ id }) => id);
    const kept = ids.filter((id) => chosen.includes(id));
    return kept.length > 0 ? kept : ids;
  }
  return {
    flyways: resolve(options.flyways, saved?.flyways),
    packs: resolve(options.packs, saved?.packs ?? [corePack]),
    distantLookAlikes: saved?.distantLookAlikes ?? false,
  };
}
