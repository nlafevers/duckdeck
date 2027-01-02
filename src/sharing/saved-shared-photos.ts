import { z } from 'zod';
import { observationSchema } from './protocol';
import { loadValue, saveValue } from '../storage/saved-value';

const storageKey = 'duckdeck.shared-photos';

const sharedPhotoSchema = z.object({
  observation: observationSchema,
  /** The species, as DuckDeck's ID. */
  taxon: z.string(),
});
export type SharedPhoto = z.infer<typeof sharedPhotoSchema>;

/**
 * What the player shared from this device, the latest first. Only the device knows it, because the
 * service does not keep who shared a photo (D-105).
 */
export function loadSharedPhotos(): SharedPhoto[] {
  return loadValue(storageKey, z.array(sharedPhotoSchema)) ?? [];
}

/** Saves the list on this device. Returns false when the browser does not allow it. */
export function saveSharedPhotos(photos: readonly SharedPhoto[]): boolean {
  return saveValue(storageKey, photos);
}
