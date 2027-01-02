import { categoryNames, listPhotoGaps, photosPerCategory } from '../progress/journal';
import { listReleased } from './curation';
import { getFlyways, type ContentLibrary } from './integrity';
import { findLastSearch } from './photo-searches';
import { abundanceSchema, speciesGroupSchema, type Pack, type Region } from './schema';
import { formatTable, type Row } from './table';

function reportPack(library: ContentLibrary, pack: Pack, flyways: Region[]): string {
  const packTaxa = new Set(pack.taxa);
  const taxa = library.taxa.filter((taxon) => packTaxa.has(taxon.id));
  const abundanceIn = (taxon: string, region: string) =>
    library.taxonRegions.find((record) => record.taxon === taxon && record.region === region)
      ?.abundance;
  const flywayNames = flyways.map((flyway) => flyway.name);

  const groupRows = speciesGroupSchema.options.flatMap((group): Row[] => {
    const members = taxa.filter((taxon) => taxon.group === group);
    if (members.length === 0) return [];
    const counts = flyways.map(
      (flyway) => members.filter((taxon) => abundanceIn(taxon.id, flyway.id)).length,
    );
    return [[group, members.length, ...counts]];
  });
  const totals = flyways.map(
    (flyway) => taxa.filter((taxon) => abundanceIn(taxon.id, flyway.id)).length,
  );
  const abundanceRows = abundanceSchema.options.map((abundance): Row => [
    abundance,
    ...flyways.map(
      (flyway) => taxa.filter((taxon) => abundanceIn(taxon.id, flyway.id) === abundance).length,
    ),
  ]);
  const taxonRows = taxa.map((taxon): Row => [
    taxon.commonName,
    ...flyways.map((flyway) => abundanceIn(taxon.id, flyway.id) ?? '-'),
  ]);

  const released = listReleased(library.curations);
  const gaps = taxa.map((taxon) => {
    const photos = released.find((curation) => curation.taxon === taxon.id)?.photos ?? [];
    return { taxon, missing: listPhotoGaps(photos, taxon) };
  });
  const incomplete = gaps.filter(({ missing }) => missing.length > 0);
  const gapRows = incomplete.map(({ taxon, missing }): Row => [
    taxon.commonName,
    missing
      .map(({ category, missing: count }) => `${String(count)} × ${categoryNames[category]}`)
      .join(', '),
    missing
      .filter(({ category }) => !findLastSearch(library.photoSearches, taxon.id, category))
      .map(({ category }) => categoryNames[category])
      .join(', ') || '-',
  ]);

  return [
    `## Pack: ${pack.name} (${String(taxa.length)} taxa)`,
    '### Taxa per group and flyway',
    formatTable(
      ['Group', 'All', ...flywayNames],
      [...groupRows, ['Total', taxa.length, ...totals]],
    ),
    '### Taxa per abundance and flyway',
    formatTable(['Abundance', ...flywayNames], abundanceRows),
    '### Abundance of each taxon',
    formatTable(['Taxon', ...flywayNames], taxonRows),
    '### Photos needed before each species can be mastered',
    `${String(taxa.length - incomplete.length)} of ${String(taxa.length)} species can be mastered. That takes ${String(photosPerCategory)} photos of each kind.`,
    ...(incomplete.length > 0
      ? [formatTable(['Taxon', 'Still needed', 'Not searched yet'], gapRows)]
      : []),
  ].join('\n\n');
}

function reportRegions(library: ContentLibrary, flyways: Region[]): string {
  const regions = library.regionSets.flatMap((set) => set.regions);
  const rows = flyways.map((flyway): Row => {
    const members = regions.filter((region) =>
      region.parents.some((parent) => parent.region === flyway.id),
    );
    const states = members.filter((region) => region.kind === 'state').length;
    return [flyway.name, states, members.length - states];
  });
  return ['## Regions', formatTable(['Flyway', 'States', 'Provinces and territories'], rows)].join(
    '\n\n',
  );
}

/** Summarizes content as Markdown: taxa per pack, group, and flyway, and missing photos. */
export function formatContentReport(library: ContentLibrary): string {
  const flyways = getFlyways(library);
  return [
    '# DuckDeck content report',
    ...library.packs.map((pack) => reportPack(library, pack, flyways)),
    reportRegions(library, flyways),
  ].join('\n\n');
}
