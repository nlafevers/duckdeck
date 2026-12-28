import { findCeilingProblems } from './ceilings';
import { findDuplicates } from './duplicates';
import type { ContentLibrary } from './integrity';
import type {
  FederalRegulations,
  NoBag,
  RegulationStatus,
  Source,
  StateRegulations,
} from './schema';

/** Agencies whose sites do not end in ".gov". */
const otherOfficialSites = [
  'agfc.com',
  'azgfd.com',
  'mdwfp.com',
  'myfwc.com',
  'ndow.org',
  'outdooralabama.com',
  'state.co.us',
  'state.mn.us',
  'vtfishandwildlife.com',
  'wildlifedepartment.com',
];

/** Where many state agencies publish the full text of their official yearly guides (D-109). */
const officialGuides = 'https://www.eregulations.com/assets/docs/';

/** Whether a government agency published a page. Limits may not rest on anything else (D-009). */
export function isOfficial(url: string): boolean {
  const { hostname, href } = new URL(url);
  return (
    hostname.endsWith('.gov') ||
    href.startsWith(officialGuides) ||
    otherOfficialSites.some((site) => hostname === site || hostname.endsWith(`.${site}`))
  );
}

/** What the rules say about a bird in a state, with the sources they come from. */
export interface TaxonStatus {
  status: RegulationStatus;
  sources: Source[];
}

/** Null for a bird that the rules do not cover. */
export function findStatus(
  taxon: string,
  state: StateRegulations,
  federal: FederalRegulations,
): TaxonStatus | null {
  const covers = ({ taxa }: { taxa: readonly string[] }) => taxa.includes(taxon);
  const cite = (from: readonly Source[], ids: readonly string[]) =>
    from.filter(({ id }) => ids.includes(id));

  for (const { noBag, sources } of [federal, state]) {
    const entry = noBag.find(covers);
    if (entry) return { status: entry.status, sources: cite(sources, entry.sources) };
  }
  const bag = state.bags.find(covers);
  if (!bag) return null;
  const rules = bag.rules.filter(covers);
  // A limit for every species alike says nothing special about this one.
  const hasOwnLimit = rules.some(({ eachSpecies }) => !eachSpecies);
  return {
    status: bag.permit || hasOwnLimit ? 'restricted' : 'huntable',
    sources: cite(
      state.sources,
      [bag, ...rules].flatMap((entry) => entry.sources),
    ),
  };
}

/** Checks the limits and closed birds of every state against the rest of the content. */
export function findRegulationProblems(library: ContentLibrary): string[] {
  const { federal, states, ceilings } = library.regulations;
  if (!federal) return [];
  const taxonIds = new Set(library.taxa.map(({ id }) => id));
  const stateIds = new Set(
    library.regionSets.flatMap(({ regions }) =>
      regions.filter(({ kind }) => kind === 'state').map(({ id }) => id),
    ),
  );

  return [
    ...findDuplicates(states.map(({ region }) => region)).map(
      (region) => `Regulations: ${String(region)} has more than one file`,
    ),
    ...findSourceProblems('Federal regulations', federal, federal.noBag),
    ...findTaxonProblems('Federal regulations', federal.noBag, taxonIds),
    ...states.flatMap((state) => {
      const label = `Regulations of ${state.region}`;
      const entries = [...state.bags, ...state.noBag];
      return [
        ...(stateIds.has(state.region) ? [] : [`${label}: the state does not exist`]),
        ...findSourceProblems(label, state, [
          ...entries,
          ...state.bags.flatMap(({ rules }) => rules),
        ]),
        ...findTaxonProblems(label, entries, taxonIds),
        ...findCoverageProblems(label, [...entries, ...federal.noBag], taxonIds),
        ...findBagProblems(label, state),
      ];
    }),
    ...ceilings.flatMap((flyway) => {
      const label = `Federal limits of ${flyway.region}`;
      return [
        ...findSourceProblems(label, flyway, flyway.ceilings),
        ...findTaxonProblems(label, flyway.ceilings, taxonIds),
      ];
    }),
    ...findCeilingProblems(library),
  ];
}

function findSourceProblems(
  label: string,
  { sources }: Pick<FederalRegulations, 'sources'>,
  entries: readonly Pick<NoBag, 'sources'>[],
): string[] {
  const ids = sources.map(({ id }) => id);
  const cited = new Set(entries.flatMap((entry) => entry.sources));
  return [
    ...findDuplicates(ids).map((id) => `${label}: source ${String(id)} is listed twice`),
    ...sources
      .filter(({ url }) => !isOfficial(url))
      .map(({ id }) => `${label}: source ${id} is not an official site`),
    ...[...cited]
      .filter((id) => !ids.includes(id))
      .map((id) => `${label}: source ${id} does not exist`),
    ...ids.filter((id) => !cited.has(id)).map((id) => `${label}: nothing cites source ${id}`),
  ];
}

function findTaxonProblems(
  label: string,
  entries: readonly Pick<NoBag, 'taxa'>[],
  taxonIds: ReadonlySet<string>,
): string[] {
  return entries
    .flatMap(({ taxa }) => taxa)
    .filter((id) => !taxonIds.has(id))
    .map((id) => `${label}: taxon ${id} does not exist`);
}

/** Every bird is in exactly one bag, or in none for a reason. */
function findCoverageProblems(
  label: string,
  entries: readonly Pick<NoBag, 'taxa'>[],
  taxonIds: ReadonlySet<string>,
): string[] {
  const listed = entries.flatMap(({ taxa }) => taxa);
  return [
    ...findDuplicates(listed).map((id) => `${label}: taxon ${String(id)} is listed twice`),
    ...[...taxonIds]
      .filter((id) => !listed.includes(id))
      .map((id) => `${label}: taxon ${id} is missing`),
  ];
}

function findBagProblems(label: string, { bags }: StateRegulations): string[] {
  return [
    ...findDuplicates(bags.map(({ id }) => id)).map(
      (id) => `${label}: bag ${String(id)} is listed twice`,
    ),
    ...bags.flatMap((bag) => [
      ...findDuplicates(bag.rules.map((rule) => rule.label)).map(
        (rule) => `${label}: ${bag.id} has two limits called "${String(rule)}"`,
      ),
      ...bag.rules.flatMap((rule) => [
        ...rule.taxa
          .filter((id) => !bag.taxa.includes(id))
          .map((id) => `${label}: "${rule.label}" has taxon ${id}, which is not in ${bag.id}`),
        ...(rule.limit > bag.limit
          ? [`${label}: "${rule.label}" allows more than ${bag.id} as a whole`]
          : []),
      ]),
    ]),
  ];
}
