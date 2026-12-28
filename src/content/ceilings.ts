import type { ContentLibrary } from './integrity';
import type { Bag, Ceiling, FederalCeilings, StateRegulations } from './schema';

/*
 * States may be stricter than the federal limits of their flyway, but never more generous. So a
 * stored limit above the federal one was misread or is out of date (D-108).
 */

/**
 * Compares the limits of every state with the federal ones of its flyways. A state with federal
 * limits of its own, like Alaska, is compared only with those.
 */
export function findCeilingProblems({ regionSets, regulations }: ContentLibrary): string[] {
  const { states, ceilings } = regulations;
  const regions = regionSets.flatMap((set) => set.regions);
  const known = new Set(regions.map(({ id }) => id));

  return [
    ...ceilings.flatMap(({ region, ceilings: limits }) =>
      [region, ...limits.flatMap((limit) => limit.states ?? [])]
        .filter((id) => !known.has(id))
        .map((id) => `Federal limits of ${region}: the region ${id} does not exist`),
    ),
    ...states.flatMap((state) => {
      const parents = regions.find(({ id }) => id === state.region)?.parents ?? [];
      const own = ceilings.filter(({ region }) => region === state.region);
      const shared = ceilings.filter(({ region }) =>
        parents.some((parent) => parent.region === region),
      );
      return (own.length > 0 ? own : shared).flatMap((area) => compare(state, area));
    }),
  ];
}

function compare(state: StateRegulations, area: FederalCeilings): string[] {
  const label = `Regulations of ${state.region}`;
  if (state.season !== area.season) {
    return [
      `${label}: are for ${state.season}, but the federal limits of ${area.region} are for ${area.season}`,
    ];
  }
  const limits = area.ceilings.filter(({ states }) => states?.includes(state.region) ?? true);
  return [
    ...state.bags
      .flatMap(({ taxa }) => taxa)
      .filter((id) => !limits.some(({ taxa }) => taxa.includes(id)))
      .map((id) => `${label}: have a limit for ${id}, but no federal season for it`),
    ...limits.flatMap((limit) => {
      const most = findMost(state.bags, limit);
      return most > limit.limit
        ? [
            `${label}: allow ${String(most)} of "${limit.label}", but the federal limit is ${String(limit.limit)}`,
          ]
        : [];
    }),
  ];
}

/** How many of some birds a hunter could take together. */
function findMost(bags: readonly Bag[], { taxa, hensOnly }: Ceiling): number {
  return bags.reduce((total, bag) => {
    const birds = bag.taxa.filter((id) => taxa.includes(id));
    if (birds.length === 0) return total;
    /** The smallest limit that holds for all of these birds together. */
    const capOf = (some: readonly string[]) =>
      Math.min(
        bag.limit,
        ...bag.rules
          .filter((rule) => hensOnly || !rule.hensOnly)
          .filter((rule) => some.every((id) => rule.taxa.includes(id)))
          .map(({ limit, eachSpecies }) => (eachSpecies ? limit * some.length : limit)),
      );
    const each = birds.reduce((sum, id) => sum + capOf([id]), 0);
    return total + Math.min(capOf(birds), each);
  }, 0);
}
