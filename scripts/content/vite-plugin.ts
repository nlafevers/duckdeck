import type { Plugin } from 'vite';
import { buildPackManifest, PackBuildError } from '../../src/content/manifest';
import { findPhotosWithoutCopy, hostPhotos } from '../../src/content/photo-files';
import type { PackManifest } from '../../src/content/schema';
import { buildDailyPool } from '../../src/daily/pool';
import { dailyPacks } from '../../src/daily/protocol';
import { photoSite, sitePackVersion } from '../../src/packs/site-packs';
import { loadPhotoFiles } from '../photos/photo-files';
import { loadContent } from './load';
import { stampVersion } from './pack-version';

async function buildPack(packId: string): Promise<PackManifest> {
  const { library, problems } = await loadContent();
  if (problems.length > 0) throw new PackBuildError(problems);
  return buildPackManifest(library, packId, sitePackVersion);
}

/** The pack with DuckDeck's own copies of the photos. */
async function buildHostedPack(packId: string): Promise<PackManifest> {
  const [manifest, files] = await Promise.all([buildPack(packId), loadPhotoFiles()]);
  const missing = findPhotosWithoutCopy(manifest, files);
  if (missing.length > 0) {
    throw new PackBuildError([
      `Run \`npm run content:photos\`. These photos have no copy: ${missing.join(', ')}`,
    ]);
  }
  return stampVersion(hostPhotos(manifest, files, photoSite));
}

/**
 * Builds pack manifests from the content files and serves them at `packs/<pack ID>.json`, in the
 * development server and in the production build. A pack with problems stops the build. Only the
 * production build uses DuckDeck's own photo site, so that new photos can be tried at once.
 */
export function contentPacks(packIds: readonly string[]): Plugin {
  return {
    name: 'duckdeck-content-packs',

    async generateBundle() {
      const manifests = await Promise.all(packIds.map(buildHostedPack));
      for (const manifest of manifests) {
        this.emitFile({
          type: 'asset',
          fileName: `packs/${manifest.pack.id}.json`,
          source: JSON.stringify(manifest),
        });
      }
      // The results service draws the daily challenge from this file, so that both know its photos.
      const daily = manifests.filter(({ pack }) => dailyPacks.includes(pack.id));
      this.emitFile({
        type: 'asset',
        fileName: 'daily/pool.json',
        source: JSON.stringify(buildDailyPool(daily)),
      });
    },

    configureServer(server) {
      for (const id of packIds) {
        // Built again on every request, so content edits show up after a reload.
        server.middlewares.use(`${server.config.base}packs/${id}.json`, (_request, response) => {
          buildPack(id).then(
            (manifest) => {
              response.setHeader('Content-Type', 'application/json');
              response.end(JSON.stringify(manifest));
            },
            (error: unknown) => {
              server.config.logger.error(String(error));
              response.statusCode = 500;
              response.end();
            },
          );
        });
      }
    },
  };
}
