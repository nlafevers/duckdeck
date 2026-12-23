import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { z } from 'zod';
import { listReleased, toPhotos } from '../../src/content/curation';
import { photoSite } from '../../src/packs/site-packs';
import { loadContent } from '../content/load';
import { makeCopies } from './make-copies';
import { hashOf, loadPhotoFiles } from './photo-files';
import { findProblem, findUnpublished } from './publish';

/*
 * Puts the copies that are missing into the storage behind the photo site, and then checks that
 * players can load every photo. It runs before each deployment of the site. Nothing is ever deleted,
 * because players may still have an older version of the app.
 */

const bucket = 'duckdeck-photos';
const appOrigin = 'https://nlafevers.github.io';
const parallelChecks = 16;

const run = promisify(execFile);

/** Calls the AWS command line tool, which also works with Cloudflare R2. */
async function aws(...parameters: string[]): Promise<string> {
  const account = process.env['R2_ACCOUNT_ID'];
  if (!account || !process.env['AWS_ACCESS_KEY_ID'] || !process.env['AWS_SECRET_ACCESS_KEY']) {
    throw new Error('Set the R2 secrets first. content/README.md says how.');
  }
  const endpoint = `https://${account}.r2.cloudflarestorage.com`;
  const { stdout } = await run('aws', [...parameters, '--endpoint-url', endpoint], {
    env: {
      ...process.env,
      AWS_DEFAULT_REGION: 'auto',
      // R2 does not know the newer checksums that the tool adds by itself.
      AWS_REQUEST_CHECKSUM_CALCULATION: 'when_required',
      AWS_RESPONSE_CHECKSUM_VALIDATION: 'when_required',
    },
    maxBuffer: 64 * 1024 * 1024,
  });
  return stdout;
}

const listSchema = z.object({
  Contents: z.array(z.object({ Key: z.string(), Size: z.number() })).default([]),
});

async function listStored(): Promise<Map<string, number>> {
  const output = await aws('s3api', 'list-objects-v2', '--bucket', bucket, '--output', 'json');
  // An empty bucket gives no output at all.
  const { Contents } = listSchema.parse(output.trim() === '' ? {} : JSON.parse(output));
  return new Map(Contents.map(({ Key, Size }) => [Key, Size]));
}

const { library, problems } = await loadContent();
if (problems.length > 0) throw new Error(`The content has problems:\n${problems.join('\n')}`);
const files = await loadPhotoFiles();
const unpublished = new Set(findUnpublished(files, await listStored()));
const photos = listReleased(library.curations)
  .flatMap(toPhotos)
  .filter(({ id }) => unpublished.has(id));

const folder = await mkdtemp(path.join(tmpdir(), 'duckdeck-photos-'));
try {
  const failed = await makeCopies(photos, async ({ id }, copy) => {
    const known = files[id];
    if (known?.sha256 !== hashOf(copy)) throw new Error('the copy differs from the recorded one');
    await writeFile(path.join(folder, known.file), copy);
  });
  // The others are still published. The check below fails for these.
  if (failed.length > 0) console.error(`These photos have no copy:\n${failed.join('\n')}`);
  if (failed.length < photos.length) {
    // A changed photo gets a new name, so browsers can keep each file for good.
    const caching = 'public, max-age=31536000, immutable';
    await aws(
      ...['s3', 'cp', folder, `s3://${bucket}/`, '--recursive', '--no-progress'],
      ...['--content-type', 'image/webp', '--cache-control', caching],
    );
  }
  console.log(`Published ${String(photos.length - failed.length)} photos.`);
} finally {
  await rm(folder, { recursive: true });
}

const waiting = Object.values(files);
const broken: string[] = [];
async function check(): Promise<void> {
  for (let file = waiting.shift(); file; file = waiting.shift()) {
    const response = await fetch(new URL(file.file, photoSite), {
      method: 'HEAD',
      headers: { Origin: appOrigin },
    });
    const problem = findProblem(file, response, appOrigin);
    if (problem) broken.push(`${file.file}: ${problem}`);
  }
}
await Promise.all(Array.from({ length: parallelChecks }, check));
if (broken.length > 0) {
  const shown = broken.slice(0, 20).join('\n');
  throw new Error(`${String(broken.length)} photos do not work on ${photoSite}:\n${shown}`);
}
console.log(`All ${String(Object.keys(files).length)} photos work on ${photoSite}`);
