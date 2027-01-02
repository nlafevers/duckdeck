import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { sharedPhotosSchema } from '../../src/sharing/protocol';
import { fetchNorwegianCandidates } from './artsobservasjoner';
import { fetchCommonsCategory } from './commons';
import { fetchCandidates, fetchObservations, selectCandidates } from './inaturalist';
import { contentDir, loadContent } from './load';

const usage = `Usage: npm run content:candidates -- <taxon ID>... [options]
       npm run content:candidates -- <taxon ID> --commons [<category>]
       npm run content:candidates -- <taxon ID>... --norway
       npm run content:candidates -- --shared

  --limit <1-200>       observations to read on each page (default 30)
  --page <number>       the first page to read (default 1)
  --pages <number>      how many pages to read (default 1)
  --order <order>       votes, random, or created_at (default votes)
  --sex <female|male>   only observations marked with this sex
  --stage <adult|juvenile>  only observations marked with this age, not together with --sex
  --months <1-12,...>   only birds seen in these months, such as 7,8,9
  --text <word>         only observations with this word in their notes, tags, or place
  --place <place ID>    only observations from this iNaturalist place
  --shared              the photos that players shared, instead of a search

With --commons, the photos come from a category on Wikimedia Commons, by default the one with the
bird's scientific name. With --norway, they are all the photos on Artsobservasjoner that DuckDeck
may use. The other options do not apply to either.

Photos that are already in the content are left out.

Example: npm run content:candidates -- greater-scaup lesser-scaup --sex male --months 7,8,9`;

const monthsSchema = z
  .string()
  .transform((list) => list.split(',').map(Number))
  .pipe(z.array(z.int().min(1).max(12)));

const optionsSchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(200).default(30),
    page: z.coerce.number().int().positive().default(1),
    pages: z.coerce.number().int().positive().default(1),
    order: z.enum(['votes', 'random', 'created_at']).default('votes'),
    sex: z.enum(['female', 'male']).optional(),
    stage: z.enum(['adult', 'juvenile']).optional(),
    months: monthsSchema.optional(),
    text: z.string().optional(),
    place: z.coerce.number().int().positive().optional(),
  })
  .refine(({ sex, stage }) => sex === undefined || stage === undefined, {
    error: 'iNaturalist cannot search for a sex and an age at once',
  });

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    limit: { type: 'string' },
    page: { type: 'string' },
    pages: { type: 'string' },
    order: { type: 'string' },
    stage: { type: 'string' },
    months: { type: 'string' },
    text: { type: 'string' },
    sex: { type: 'string' },
    place: { type: 'string' },
    commons: { type: 'boolean', default: false },
    norway: { type: 'boolean', default: false },
    shared: { type: 'boolean', default: false },
  },
});
const options = optionsSchema.safeParse(values);
const { library } = await loadContent();
// After --commons, only the first word is a taxon ID. The rest is the name of a category.
const taxonIds = values.commons ? positionals.slice(0, 1) : positionals;
const unknown = taxonIds.filter((id) => !library.taxa.some((taxon) => taxon.id === id));

if (!options.success || (positionals.length === 0) !== values.shared || unknown.length > 0) {
  if (!options.success) console.error(z.prettifyError(options.error));
  if (unknown.length > 0) console.error(`Unknown taxa: ${unknown.join(', ')}`);
  console.error(usage);
  process.exit(1);
}

const known = new Set(
  library.curations
    .flatMap(({ photos }) => photos)
    .filter(({ source }) => source === 'inaturalist')
    .map(({ imageUrl }) => Number(new URL(imageUrl).pathname.split('/')[2])),
);
const outputDir = path.join(contentDir, '.cache/candidates');
await mkdir(outputDir, { recursive: true });

async function listShared(): Promise<void> {
  const list = sharedPhotosSchema.parse(
    JSON.parse(await readFile(path.join(contentDir, 'shared-photos.json'), 'utf8')),
  );
  const observations = await fetchObservations(list.photos.map(({ observation }) => observation));
  const candidates = list.photos.flatMap(({ observation, taxon }) => {
    const inaturalistTaxonId = library.taxa.find(({ id }) => id === taxon)?.inaturalistTaxonId;
    const found = observations.get(observation);
    if (!found || !inaturalistTaxonId) {
      console.log(`${taxon} ${String(observation)}: is no longer on iNaturalist`);
      return [];
    }
    const selected = selectCandidates(
      { total_results: 1, results: [found] },
      { taxon, inaturalistTaxonId },
    );
    for (const [reason, count] of Object.entries(selected.rejected)) {
      console.log(`${taxon} ${String(observation)}: rejected ${String(count)} (${reason})`);
    }
    return selected.candidates;
  });
  const file = path.join(outputDir, 'shared.json');
  await writeFile(file, `${JSON.stringify(candidates, null, 2)}\n`);
  console.log(
    `${String(candidates.length)} candidates from ${String(list.photos.length)} shared observations, saved to ${path.relative(process.cwd(), file)}`,
  );
}

function printRejected(rejected: Record<string, number>): void {
  for (const [reason, count] of Object.entries(rejected)) {
    console.log(`  rejected ${String(count)} (${reason})`);
  }
}

async function listNorwegian(id: string): Promise<void> {
  const name = library.taxa.find((taxon) => taxon.id === id)?.scientificName ?? id;
  const images = new Set(library.curations.flatMap(({ photos }) => photos).map((p) => p.imageUrl));
  const { candidates, rejected } = await fetchNorwegianCandidates(name, id);
  const found = candidates.filter(({ imageUrl }) => !images.has(imageUrl));
  const approved = found.filter(({ validator }) => validator !== undefined).length;
  const file = path.join(outputDir, `${id}-norway.json`);
  await writeFile(file, `${JSON.stringify(found, null, 2)}\n`);
  console.log(
    `${id}: ${String(found.length)} candidates, ${String(approved)} of them approved by a validator, saved to ${path.relative(process.cwd(), file)}`,
  );
  printRejected(rejected);
}

async function listCommons(id: string, category: string | undefined): Promise<void> {
  const taxon = library.taxa.find((item) => item.id === id);
  const name = category ?? taxon?.scientificName ?? id;
  const known = new Set(library.curations.flatMap(({ photos }) => photos).map((photo) => photo.id));
  const { candidates, rejected } = await fetchCommonsCategory(name, id);
  const found = candidates.filter((candidate) => !known.has(candidate.id));
  const file = path.join(outputDir, `${id}-commons.json`);
  await writeFile(file, `${JSON.stringify(found, null, 2)}\n`);
  console.log(
    `${id}: ${String(found.length)} candidates in “${name}”, saved to ${path.relative(process.cwd(), file)}`,
  );
  printRejected(rejected);
}

if (values.shared) await listShared();
if (values.commons) {
  for (const id of taxonIds) await listCommons(id, positionals.slice(1).join(' ') || undefined);
}

if (values.norway) {
  for (const id of taxonIds) await listNorwegian(id);
}

for (const id of values.commons || values.norway ? [] : positionals) {
  const inaturalistTaxonId = library.taxa.find((taxon) => taxon.id === id)?.inaturalistTaxonId;
  if (!inaturalistTaxonId) {
    console.error(`${id}: has no iNaturalist taxon ID`);
    process.exitCode = 1;
    continue;
  }

  const { pages, ...query } = options.data;
  const result = await fetchCandidates({ taxon: id, inaturalistTaxonId, ...query }, pages, known);
  const file = path.join(outputDir, `${id}.json`);
  await writeFile(file, `${JSON.stringify(result.candidates, null, 2)}\n`);

  console.log(
    `${id}: ${String(result.candidates.length)} candidates from ${String(result.totalObservations)} matching observations, saved to ${path.relative(process.cwd(), file)}`,
  );
  printRejected(result.rejected);
  for (const candidate of result.candidates.slice(0, 3)) {
    console.log(`  ${candidate.license}  ${candidate.sourceUrl}  ${candidate.attribution}`);
  }
}
