import { expect, it } from 'vitest';
import { makePlayableManifest } from '../../src/content/fixtures';
import { packManifestSchema } from '../../src/content/schema';
import { stampVersion } from './pack-version';

it('gives a pack a new version whenever its content changes', () => {
  const manifest = makePlayableManifest();
  const { version } = packManifestSchema.parse(stampVersion(manifest));
  expect(version).toMatch(new RegExp(`^${manifest.version.replaceAll('.', '\\.')}\\+[0-9a-f]{8}$`));
  expect(stampVersion(makePlayableManifest()).version).toBe(version);
  expect(stampVersion({ ...manifest, photos: manifest.photos.slice(1) }).version).not.toBe(version);
});
