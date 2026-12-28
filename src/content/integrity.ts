import { findCardProblems, findPhotoProblems } from './photos';
import { toCards, toPhotos } from './curation';
import type {
  Curation,
  DifficultyRecords,
  FederalCeilings,
  FederalRegulations,
  LookAlikeChanges,
  LookAlikeGroup,
  Pack,
  PhotoSearches,
  Region,
  RegionKind,
  RegionSet,
  Source,
  StateRegulations,
  Taxon,
  TaxonRegion,
} from './schema';
import { findDuplicates } from './duplicates';
import { findLabelProblems } from './labels';
import { findPhotoSearchProblems } from './photo-searches';
import { findRegulationProblems } from './regulations';

/** All authored content, from which packs are built. */
export interface ContentLibrary {
  sources: Source[];
  taxa: Taxon[];
  lookAlikeGroups: LookAlikeGroup[];
  packs: Pack[];
  regionSets: RegionSet[];
  taxonRegions: TaxonRegion[];
  curations: Curation[];
  difficulty: DifficultyRecords;
  lookAlikeChanges: LookAlikeChanges;
  regulations: Regulations;
  photoSearches: PhotoSearches;
}

export interface Regulations {
  /** Null in a pack, and when the file cannot be read, which is a problem of its own. */
  federal: FederalRegulations | null;
  states: StateRegulations[];
  /** By flyway. A flyway without any is not checked. */
  ceilings: FederalCeilings[];
}

const allowedParentKinds: Record<RegionKind, readonly RegionKind[]> = {
  flyway: [],
  state: ['flyway'],
  province: ['flyway'],
  territory: ['flyway'],
  zone: ['state', 'province', 'territory'],
};

/**
 * Checks everything a schema cannot see in one record: unique IDs and references between records.
 * Returns one message per problem; an empty list means the content is consistent.
 */
export function findIntegrityProblems(library: ContentLibrary): string[] {
  return [
    ...findDuplicateProblems(library),
    ...findTaxonProblems(library.taxa),
    ...findLookAlikeGroupProblems(library),
    ...findLookAlikeChangeProblems(library),
    ...library.regionSets.flatMap(findRegionProblems),
    ...findTaxonRegionProblems(library),
    ...findPackProblems(library),
    ...findSourceProblems(library),
    ...findCurationProblems(library),
    ...findRegulationProblems(library),
    ...findPhotoSearchProblems(library.photoSearches, library.taxa),
  ];
}

function findDuplicateProblems({
  sources,
  taxa,
  lookAlikeGroups,
  packs,
  regionSets,
}: ContentLibrary): string[] {
  const forms = taxa.flatMap((taxon) => taxon.forms?.listed ?? []);
  const collections: [string, (string | number)[]][] = [
    ['source ID', sources.map((source) => source.id)],
    ['taxon ID', [...taxa, ...forms].map(({ id }) => id)],
    ['look-alike group ID', lookAlikeGroups.map((group) => group.id)],
    ['pack ID', packs.map((pack) => pack.id)],
    ['region set ID', regionSets.map((set) => set.id)],
    ['region ID', regionSets.flatMap((set) => set.regions.map((region) => region.id))],
    ['common name', [...taxa, ...forms].map(({ commonName }) => commonName)],
    ['scientific name', [...taxa, ...forms].map(({ scientificName }) => scientificName)],
    ['banding code', taxa.map((taxon) => taxon.bandingCode).filter((value) => value !== null)],
    [
      'iNaturalist taxon ID',
      [...taxa, ...forms]
        .map(({ inaturalistTaxonId }) => inaturalistTaxonId)
        .filter((value) => value !== null),
    ],
  ];
  return collections.flatMap(([label, values]) =>
    findDuplicates(values).map((value) => `Duplicate ${label}: ${String(value)}`),
  );
}

function findTaxonProblems(taxa: readonly Taxon[]): string[] {
  const problems: string[] = [];
  const byId = new Map(taxa.map((taxon) => [taxon.id, taxon]));

  for (const taxon of taxa) {
    const label = `Taxon ${taxon.id}`;

    for (const { id, scientificName } of taxon.forms?.listed ?? []) {
      if (!scientificName.startsWith(`${taxon.scientificName} `))
        problems.push(`${label}: form ${id} has the scientific name of another species`);
    }

    for (const duplicate of findDuplicates(taxon.otherNames)) {
      problems.push(`${label}: other name ${String(duplicate)} is listed twice`);
    }
    for (const name of taxon.otherNames) {
      // A name that hunters share is fine, but not one that belongs to another species.
      if (taxa.some(({ commonName }) => commonName === name))
        problems.push(`${label}: other name ${name} is the common name of a species`);
    }
    for (const duplicate of findDuplicates(taxon.lookAlikes)) {
      problems.push(`${label}: look-alike ${String(duplicate)} is listed twice`);
    }
    for (const id of taxon.lookAlikes) {
      const lookAlike = byId.get(id);
      if (id === taxon.id) problems.push(`${label}: is listed as its own look-alike`);
      else if (!lookAlike) problems.push(`${label}: look-alike ${id} does not exist`);
      else if (!lookAlike.lookAlikes.includes(taxon.id))
        problems.push(`${label}: look-alike ${id} does not list ${taxon.id} back`);
    }
  }
  return problems;
}

function findLookAlikeChangeProblems({ taxa, lookAlikeChanges }: ContentLibrary): string[] {
  const { added, removed } = lookAlikeChanges;
  const ids = new Set(taxa.map(({ id }) => id));
  return [...added, ...removed].flatMap((pair) =>
    pair.filter((id) => !ids.has(id)).map((id) => `Look-alike changes: taxon ${id} does not exist`),
  );
}

function findRegionProblems({ regions }: RegionSet): string[] {
  const problems: string[] = [];
  const byId = new Map(regions.map((region) => [region.id, region]));

  for (const region of regions) {
    const label = `Region ${region.id}`;
    const allowed = allowedParentKinds[region.kind];

    if (allowed.length > 0 && region.parents.length === 0) {
      problems.push(`${label}: a ${region.kind} needs at least one parent region`);
    }
    for (const duplicate of findDuplicates(region.parents.map((parent) => parent.region))) {
      problems.push(`${label}: parent ${String(duplicate)} is listed twice`);
    }
    for (const { region: parentId } of region.parents) {
      const parent = byId.get(parentId);
      if (!parent) problems.push(`${label}: parent ${parentId} does not exist in its region set`);
      else if (!allowed.includes(parent.kind))
        problems.push(`${label}: a ${region.kind} cannot be inside a ${parent.kind}`);
    }
  }
  return problems;
}

function findTaxonRegionProblems({ taxa, regionSets, taxonRegions }: ContentLibrary): string[] {
  const taxonIds = new Set(taxa.map((taxon) => taxon.id));
  const regionIds = new Set(regionSets.flatMap((set) => set.regions.map((region) => region.id)));
  const keys = taxonRegions.map(({ taxon, region }) => `${taxon} in ${region}`);

  return [
    ...findDuplicates(keys).map((key) => `Duplicate abundance record: ${String(key)}`),
    ...taxonRegions.flatMap(({ taxon, region }) => [
      ...(taxonIds.has(taxon) ? [] : [`Abundance record: taxon ${taxon} does not exist`]),
      ...(regionIds.has(region) ? [] : [`Abundance record: region ${region} does not exist`]),
    ]),
  ];
}

function findLookAlikeGroupProblems({ taxa, lookAlikeGroups }: ContentLibrary): string[] {
  const taxonIds = new Set(taxa.map((taxon) => taxon.id));
  return lookAlikeGroups.flatMap((group) => [
    ...findDuplicates(group.taxa).map(
      (id) => `Look-alike group ${group.id}: taxon ${String(id)} is listed twice`,
    ),
    ...group.taxa
      .filter((id) => !taxonIds.has(id))
      .map((id) => `Look-alike group ${group.id}: taxon ${id} does not exist`),
  ]);
}

function findPackProblems(library: ContentLibrary): string[] {
  const problems: string[] = [];
  const taxonIds = new Set(library.taxa.map((taxon) => taxon.id));
  const flywayIds = new Set(getFlyways(library).map((flyway) => flyway.id));
  const taxaInFlyways = new Set(
    library.taxonRegions
      .filter((record) => flywayIds.has(record.region))
      .map((record) => record.taxon),
  );

  for (const pack of library.packs) {
    const label = `Pack ${pack.id}`;
    for (const duplicate of findDuplicates(pack.taxa)) {
      problems.push(`${label}: taxon ${String(duplicate)} is listed twice`);
    }
    for (const id of pack.taxa) {
      if (!taxonIds.has(id)) problems.push(`${label}: taxon ${id} does not exist`);
      else if (!taxaInFlyways.has(id))
        problems.push(`${label}: taxon ${id} does not occur in any flyway`);
    }
  }

  const packedTaxa = new Set(library.packs.flatMap((pack) => pack.taxa));
  for (const id of taxonIds) {
    if (!packedTaxa.has(id)) problems.push(`Taxon ${id}: is not in any pack`);
  }
  return problems;
}

function findSourceProblems({ sources, taxa, regionSets, taxonRegions }: ContentLibrary): string[] {
  const sourceIds = new Set(sources.map((source) => source.id));
  const citations: [string, string[]][] = [
    ...taxa
      .flatMap((taxon) => [taxon, ...(taxon.forms?.listed ?? [])])
      .map(({ id, sources: cited }): [string, string[]] => [`Taxon ${id}`, cited]),
    ...regionSets.map((set): [string, string[]] => [`Region set ${set.id}`, set.sources]),
    ...taxonRegions.map((record): [string, string[]] => [
      `Abundance of ${record.taxon} in ${record.region}`,
      record.sources,
    ]),
  ];
  return citations.flatMap(([label, ids]) =>
    ids.filter((id) => !sourceIds.has(id)).map((id) => `${label}: source ${id} does not exist`),
  );
}

function findCurationProblems({ taxa, curations }: ContentLibrary): string[] {
  const photos = curations.flatMap(toPhotos);
  return [
    ...findDuplicates(curations.map((curation) => curation.taxon)).map(
      (taxon) => `Curation: taxon ${String(taxon)} has more than one file`,
    ),
    ...findPhotoProblems(photos, taxa),
    ...findLabelProblems(curations, taxa),
    ...findCardProblems(toCards(curations), photos),
  ];
}

export function getFlyways(library: Pick<ContentLibrary, 'regionSets'>): Region[] {
  return library.regionSets.flatMap((set) =>
    set.regions.filter((region) => region.kind === 'flyway'),
  );
}
