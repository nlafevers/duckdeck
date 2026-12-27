import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import * as prettier from 'prettier';
import { toCards, toPhotos } from '../../src/content/curation';
import { playerResultsSchema, type Curation } from '../../src/content/schema';
import { listEngineCards } from '../../src/game/deck';
import { contentDir, loadContent } from '../content/load';
import { connect, loadPlayers } from './accounts';
import {
  describeShortage,
  findNewDoubts,
  fitResults,
  formatReport,
  holdBack,
  isWorthwhile,
} from './fit';

/*
 * Works out the results of all players again, and writes them into the content files. The workflow
 * in .github/workflows/results.yml runs it every month and opens a pull request with the changes.
 * It prints only totals, because the log is public.
 */

const { CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN } = process.env;
const [reportFile] = process.argv.slice(2);
if (!CLOUDFLARE_ACCOUNT_ID || !CLOUDFLARE_API_TOKEN || !reportFile) {
  console.error('Usage: npm run results:fit -- <file for the report>');
  console.error('It needs CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN.');
  process.exit(1);
}

const { library, problems } = await loadContent();
if (problems.length > 0) {
  console.error(`The content has problems:\n${problems.join('\n')}`);
  process.exit(1);
}
const { taxa, curations } = library;
const photos = curations.flatMap(toPhotos);
const query = await connect(CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN);
const fit = fitResults(
  await loadPlayers(query, new Map(taxa.map((taxon) => [taxon.id, taxon]))),
  listEngineCards([{ taxa, photos, cards: toCards(curations) }]),
  taxa,
);

/** The curation files as they are. A record that went through its schema has its fields reordered. */
function readCurations(): Promise<Curation[]> {
  return Promise.all(
    curations.map(async ({ taxon }) => {
      const file = path.join(contentDir, 'curation', `${taxon}.json`);
      return JSON.parse(await readFile(file, 'utf8')) as Curation;
    }),
  );
}

async function writeContent(name: string, content: unknown): Promise<void> {
  const file = path.join(contentDir, name);
  const options = await prettier.resolveConfig(file);
  const json = JSON.stringify(content, null, 2);
  await writeFile(file, await prettier.format(json, { ...options, filepath: file }));
}

const resultsFile = 'results.json';
const before = playerResultsSchema.parse(
  JSON.parse(await readFile(path.join(contentDir, resultsFile), 'utf8')),
);
const doubts = findNewDoubts(fit.suspects, curations);
if (!fit.results) {
  console.log(describeShortage(fit));
} else if (doubts.length === 0 && !isWorthwhile(before, fit.results)) {
  console.log('Nothing changed enough for a new version.');
} else {
  await writeContent(resultsFile, fit.results);
  const today = new Date().toISOString().slice(0, 10);
  for (const curation of holdBack(await readCurations(), doubts, today)) {
    await writeContent(`curation/${curation.taxon}.json`, curation);
  }
  const urls = new Map(photos.map(({ id, sourceUrl }) => [id, sourceUrl]));
  const report = formatReport(fit, before, fit.results, doubts, urls, taxa);
  await writeFile(reportFile, `${report}\n`);
  console.log(report);
}
