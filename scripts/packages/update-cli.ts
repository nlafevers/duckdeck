import { execFile } from 'node:child_process';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import packageJson from '../../package.json' with { type: 'json' };
import { heldBack } from './held-back';
import {
  describeUpdates,
  explain,
  findActions,
  findChanges,
  newestMajor,
  readNames,
  readPublished,
  readVersions,
  updatesUntil,
  type LeftOut,
} from './updates';

/*
 * Updates the packages in package-lock.json within the ranges of package.json, and writes a report
 * when something changed. The workflow in .github/workflows/packages.yml runs it every month.
 *
 * It only looks versions up. Nothing new is installed or run here, because the workflow may change
 * the repository.
 */

const [reportFile] = process.argv.slice(2);
if (!reportFile) {
  console.error('Usage: npm run packages:update -- <report file>');
  process.exit(1);
}

const run = promisify(execFile);
const lockfile = 'package-lock.json';
const workflowsFolder = '.github/workflows';
const readLockfile = async () => readVersions(JSON.parse(await readFile(lockfile, 'utf8')));

const { stdout: changedAt } = await run('git', ['log', '-1', '--format=%cI', '--', lockfile]);
const until = updatesUntil(new Date(), new Date(changedAt.trim()));

const before = await readLockfile();
await run('npm', [
  'update',
  '--package-lock-only',
  '--ignore-scripts',
  '--no-audit',
  `--before=${until.toISOString()}`,
]);
const after = await readLockfile();

const names = readNames(packageJson);

async function findPackage(name: string): Promise<LeftOut[]> {
  const response = await fetch(`https://registry.npmjs.org/${name}`);
  if (!response.ok) throw new Error(`The registry answered HTTP ${String(response.status)}`);
  const published = readPublished(name, await response.json());
  const used = after.get(`node_modules/${name}`);
  if (used === undefined) throw new Error(`${lockfile} lacks ${name}`);
  const reason = explain(used, published, until, heldBack[name]);
  const { latest, releaseNotes } = published;
  return reason === null ? [] : [{ name, used, latest, reason, releaseNotes }];
}

async function findAction(name: string, majors: ReadonlySet<number>): Promise<LeftOut[]> {
  const project = `https://github.com/${name}`;
  const { stdout: tags } = await run('git', ['ls-remote', '--tags', project]);
  const newest = newestMajor(tags);
  return [...majors]
    .filter((major) => major < newest)
    .map((major) => ({
      name,
      used: `v${String(major)}`,
      latest: `v${String(newest)}`,
      reason: 'A workflow may not change workflow files.',
      releaseNotes: `${project}/releases`,
    }));
}

const workflows = await Promise.all(
  (await readdir(workflowsFolder)).map((file) => readFile(`${workflowsFolder}/${file}`, 'utf8')),
);
const [packages, actions] = await Promise.all([
  Promise.all(names.map(findPackage)),
  Promise.all([...findActions(workflows)].map(([name, majors]) => findAction(name, majors))),
]);

const changes = findChanges(before, after, names);
const report = describeUpdates({
  until,
  changes,
  packages: packages.flat(),
  actions: actions.flat(),
});
if (changes.length > 0) await writeFile(reportFile, `${report}\n`);
console.log(report);
