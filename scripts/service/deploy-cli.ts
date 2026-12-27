import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { serviceUrl } from '../../src/account/service';
import { databaseName, fillInDatabase, findDatabase } from './config';

/*
 * Publishes the results service at Cloudflare: its database, changes to the tables, and the code.
 * The deploy workflow runs it, with a key from the repository's secrets.
 */

/** Not in the repository (see .gitignore). Next to the original, because it names other files. */
const configFile = 'service/wrangler.deploy.jsonc';
/** The empty name stands for the real service, not the one for the browser tests. */
const configuration = ['-c', configFile, '--env', ''];

function wrangler(...args: string[]): string {
  return execFileSync('npx', ['wrangler', ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });
}

function findOrCreateDatabase(): string {
  const existing = findDatabase(wrangler('d1', 'list', '--json'));
  if (existing) return existing;
  console.log(`Creating the database ${databaseName}`);
  wrangler('d1', 'create', databaseName, '--location', 'enam');
  const created = findDatabase(wrangler('d1', 'list', '--json'));
  if (!created) throw new Error('The new database is not in the list');
  return created;
}

/** The first time, it takes Cloudflare a few minutes to set up the address. */
async function waitUntilHealthy(): Promise<void> {
  const attempts = 30;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const response = await fetch(`${serviceUrl}/health`).catch(() => null);
    if (response?.ok) return;
    console.log(`The service does not answer yet (${String(response?.status ?? 'no connection')})`);
    if (attempt < attempts) await wait(10_000);
  }
  throw new Error(`${serviceUrl} does not answer`);
}

const id = findOrCreateDatabase();
await writeFile(configFile, fillInDatabase(await readFile('service/wrangler.jsonc', 'utf8'), id));
console.log(wrangler('d1', 'migrations', 'apply', 'DB', '--remote', ...configuration));
console.log(wrangler('deploy', ...configuration));
await waitUntilHealthy();
console.log(`The service answers at ${serviceUrl}`);
