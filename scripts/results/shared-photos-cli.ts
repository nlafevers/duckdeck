import { appendFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { sharedPhotosSchema } from '../../src/sharing/protocol';
import { contentDir, loadContent } from '../content/load';
import { writeContent } from '../content/write';
import { connect } from './accounts';
import { addSharedPhotos, describeSharedPhotos } from './shared-photos';

/*
 * Puts the photos that players shared on the list in `content/shared-photos.json`. The workflow in
 * .github/workflows/results.yml runs it every month, after the results of all players.
 */

const { CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN } = process.env;
const [reportFile] = process.argv.slice(2);
if (!CLOUDFLARE_ACCOUNT_ID || !CLOUDFLARE_API_TOKEN || !reportFile) {
  console.error('Usage: npm run results:photos -- <file for the report>');
  console.error('It needs CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN.');
  process.exit(1);
}

const file = 'shared-photos.json';
const before = sharedPhotosSchema.parse(
  JSON.parse(await readFile(path.join(contentDir, file), 'utf8')),
);
const { library } = await loadContent();
const query = await connect(CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN);
const { list, added } = await addSharedPhotos(query, before, library.curations);
if (added.length === 0) {
  console.log('Players shared no new photos.');
} else {
  await writeContent(file, list);
  const report = describeSharedPhotos(added, library.taxa);
  await appendFile(reportFile, `\n${report}\n`);
  console.log(report);
}
