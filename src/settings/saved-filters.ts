import { z } from 'zod';
import type { Filters } from '../game/filters';
import { loadValue, saveValue } from '../storage/saved-value';

const storageKey = 'duckdeck.filters';

const filtersSchema = z.object({
  flyways: z.array(z.string()),
  packs: z.array(z.string()),
  distantLookAlikes: z.boolean(),
});

/** The filters saved on this device, or null when there are none or they cannot be read. */
export function loadFilters(): Filters | null {
  return loadValue(storageKey, filtersSchema);
}

/** Saves the filters on this device. Returns false when the browser does not allow it. */
export function saveFilters(filters: Filters): boolean {
  return saveValue(storageKey, filters);
}
