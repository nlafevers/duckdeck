import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { sharedPhotosSchema } from '../../src/sharing/protocol';
import { fetchCandidates, fetchObservations, selectCandidates } from './inaturalist';
import { contentDir, loadContent } from './load';

const usage = `Usage: npm run content:candidates -- <taxon ID>... [options]
       npm run content:candidates -- --shared

  --limit <1-200>       observations to read per taxon (default 30)
  --order <order>       votes, random, or created_at (default votes)
  --sex <female|male>   only observations marked with this sex
  --place <place ID>    only observations from this iNaturalist place
  --shared              the photos that players shared, instead of a search

Example: npm run content:candidates -- greater-scaup lesser-scaup --limit 50`;

const optionsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(30),
  order: z.enum(['votes', 'random', 'created_at']).default('votes'),
  sex: z.enum(['female', 'male']).optional(),
  place: z.coerce.number().int().positive().optional(),
});

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    limit: { type: 'string' },
    order: { type: 'string' },
    sex: { type: 'string' },
    place: { type: 'string' },
    shared: { type: 'boolean', default: false },
  },
});
const options = optionsSchema.safeParse(values);
const { library } = await loadContent();
const unknown = positionals.filter((id) => !library.taxa.some((taxon) => taxon.id === id));

if (!options.success || (positionals.length === 0) !== values.shared || unknown.length > 0) {
  if (!options.success) console.error(z.prettifyError(options.error));
  if (unknown.length > 0) console.error(`Unknown taxa: ${unknown.join(', ')}`);
  console.error(usage);
  process.exit(1);
}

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

if (values.shared) await listShared();

for (const [index, id] of positionals.entries()) {
  // iNaturalist asks for no more than about one request per second.
  if (index > 0) await wait(1000);

  const inaturalistTaxonId = library.taxa.find((taxon) => taxon.id === id)?.inaturalistTaxonId;
  if (!inaturalistTaxonId) {
    console.error(`${id}: has no iNaturalist taxon ID`);
    process.exitCode = 1;
    continue;
  }

  const result = await fetchCandidates({ taxon: id, inaturalistTaxonId, ...options.data });
  const file = path.join(outputDir, `${id}.json`);
  await writeFile(file, `${JSON.stringify(result.candidates, null, 2)}\n`);

  console.log(
    `${id}: ${String(result.candidates.length)} candidates from ${String(result.totalObservations)} matching observations, saved to ${path.relative(process.cwd(), file)}`,
  );
  for (const [reason, count] of Object.entries(result.rejected)) {
    console.log(`  rejected ${String(count)} (${reason})`);
  }
  for (const candidate of result.candidates.slice(0, 3)) {
    console.log(`  ${candidate.license}  ${candidate.sourceUrl}  ${candidate.attribution}`);
  }
}
