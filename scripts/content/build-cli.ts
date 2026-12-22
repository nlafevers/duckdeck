import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { buildPackManifest, PackBuildError } from '../../src/content/manifest';
import { formatManifestReport } from '../../src/content/manifest-report';
import { sitePackVersion } from '../../src/packs/site-packs';
import { contentDir, loadContent } from './load';

const [packId, version = sitePackVersion] = process.argv.slice(2);
if (!packId) {
  console.error('Usage: npm run content:build -- <pack ID> [version]');
  process.exit(1);
}

const { library, problems } = await loadContent();
try {
  if (problems.length > 0) throw new PackBuildError(problems);
  const manifest = buildPackManifest(library, packId, version);

  // Built manifests are not committed. Nothing here publishes them.
  const file = path.join(contentDir, '.cache/packs', `${packId}.json`);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(formatManifestReport(manifest));
  console.log(`\nSaved to ${path.relative(process.cwd(), file)}`);
} catch (error) {
  if (!(error instanceof PackBuildError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
