import { z } from 'zod';
import type { Filters } from '../game/filters';

const storageKey = 'duckdeck.filters';

const filtersSchema = z.object({
  flyways: z.array(z.string()),
  packs: z.array(z.string()),
  distantLookAlikes: z.boolean(),
});

/** The filters saved on this device, or null when there are none or they cannot be read. */
export function loadFilters(): Filters | null {
  try {
    const saved = localStorage.getItem(storageKey);
    return saved === null ? null : filtersSchema.parse(JSON.parse(saved));
  } catch (error) {
    console.error(error);
    return null;
  }
}

/** Saves the filters on this device. Returns false when the browser does not allow it. */
export function saveFilters(filters: Filters): boolean {
  try {
    localStorage.setItem(storageKey, JSON.stringify(filters));
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
}
