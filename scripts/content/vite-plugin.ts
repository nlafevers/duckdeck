import type { Plugin } from 'vite';
import { buildPackManifest, PackBuildError } from '../../src/content/manifest';
import { sitePackVersion } from '../../src/packs/site-packs';
import { loadContent } from './load';

async function buildPackFile(packId: string): Promise<string> {
  const { library, problems } = await loadContent();
  if (problems.length > 0) throw new PackBuildError(problems);
  return JSON.stringify(buildPackManifest(library, packId, sitePackVersion));
}

/**
 * Builds pack manifests from the content files and serves them at `packs/<pack ID>.json`, in the
 * development server and in the production build. A pack with problems stops the build.
 */
export function contentPacks(packIds: readonly string[]): Plugin {
  return {
    name: 'duckdeck-content-packs',

    async generateBundle() {
      for (const id of packIds) {
        this.emitFile({
          type: 'asset',
          fileName: `packs/${id}.json`,
          source: await buildPackFile(id),
        });
      }
    },

    configureServer(server) {
      for (const id of packIds) {
        // Built again on every request, so content edits show up after a reload.
        server.middlewares.use(`${server.config.base}packs/${id}.json`, (_request, response) => {
          buildPackFile(id).then(
            (json) => {
              response.setHeader('Content-Type', 'application/json');
              response.end(json);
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
