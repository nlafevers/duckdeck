import { z } from 'zod';
import { loadValue, saveValue } from '../storage/saved-value';

const storageKey = 'duckdeck.downloads';

/** The IDs of the downloads that the player chose to keep on this device. */
export function loadChosenDownloads(): string[] {
  return loadValue(storageKey, z.array(z.string())) ?? [];
}

/** Returns false when the browser does not allow it. */
export function saveChosenDownloads(chosen: readonly string[]): boolean {
  return saveValue(storageKey, chosen);
}
