import { getFlyways, type ContentLibrary } from './integrity';
import { abundanceSchema, speciesGroupSchema, type Pack, type Region } from './schema';

type Row = (string | number)[];

/** Formats rows as a Markdown table, padded so it also reads well in a terminal. */
function formatTable(header: string[], rows: Row[]): string {
  const cells = [header, ...rows.map((row) => row.map(String))];
  const widths = header.map((_, column) =>
    Math.max(3, ...cells.map((row) => row[column]?.length ?? 0)),
  );
  const lines = cells.map(
    (row) => `| ${widths.map((width, i) => (row[i] ?? '').padEnd(width)).join(' | ')} |`,
  );
  const divider = `| ${widths.map((width) => '-'.repeat(width)).join(' | ')} |`;
  return [lines[0], divider, ...lines.slice(1)].join('\n');
}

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

/** Summarizes content as Markdown: taxa per pack, group, and flyway. */
export function formatContentReport(library: ContentLibrary): string {
  const flyways = getFlyways(library);
  return [
    '# DuckDeck content report',
    ...library.packs.map((pack) => reportPack(library, pack, flyways)),
    reportRegions(library, flyways),
  ].join('\n\n');
}
