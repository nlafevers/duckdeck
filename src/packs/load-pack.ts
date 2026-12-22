import { packManifestSchema, type PackManifest } from '../content/schema';

/** Downloads a pack's manifest from the site and checks it before the game uses it. */
export async function loadPack(packId: string): Promise<PackManifest> {
  const response = await fetch(`${import.meta.env.BASE_URL}packs/${packId}.json`);
  if (!response.ok) {
    throw new Error(`Pack ${packId} could not be downloaded (HTTP ${String(response.status)})`);
  }
  return packManifestSchema.parse(await response.json());
}
