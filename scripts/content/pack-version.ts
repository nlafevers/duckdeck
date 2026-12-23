import { createHash } from 'node:crypto';
import type { PackManifest } from '../../src/content/schema';

/** Adds a mark of the content to the version, so that it changes whenever the content does. */
export function stampVersion(manifest: PackManifest): PackManifest {
  const mark = createHash('sha256').update(JSON.stringify(manifest)).digest('hex').slice(0, 8);
  return { ...manifest, version: `${manifest.version}+${mark}` };
}
