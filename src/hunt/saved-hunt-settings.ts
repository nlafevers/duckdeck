import { z } from 'zod';
import { idSchema } from '../content/schema';
import {
  badShotCosts,
  decisionTimes,
  defaultHunt,
  huntLengths,
  huntNamings,
  photoTimes,
  type HuntSettings,
} from './hunt';
import { loadValue, saveValue } from '../storage/saved-value';

const storageKey = 'duckdeck.hunt';

const huntSchema = z.object({
  bags: z.array(idSchema).min(1),
  length: z.literal(huntLengths),
  photoTime: z.literal(photoTimes),
  decisionTime: z.literal(decisionTimes),
  showBag: z.boolean(),
  naming: z.enum(huntNamings),
  strictNaming: z.boolean(),
  strict: z.boolean(),
  badShotCost: z.literal(badShotCosts),
});

/** How the player set up their last hunt on this device, or the default. */
export function loadHuntSettings(): HuntSettings {
  return loadValue(storageKey, huntSchema) ?? defaultHunt;
}

/** Saves the choices on this device. Returns false when the browser does not allow it. */
export function saveHuntSettings(settings: HuntSettings): boolean {
  return saveValue(storageKey, settings);
}
