import { z } from 'zod';
import { noAwards, type Awards } from './journal';
import { loadValue, saveValue } from '../storage/saved-value';

const storageKey = 'duckdeck.awards';

/** Awards saved by an earlier version lack the newer ones. */
const awardsSchema = z.object({
  mastered: z.array(z.string()),
  badges: z.array(z.string()),
  lookAlikeGroups: z.array(z.string()).default([]),
});

/** The awards saved on this device. */
export function loadAwards(): Awards {
  return loadValue(storageKey, awardsSchema) ?? noAwards;
}

/** Saves the awards on this device. Returns false when the browser does not allow it. */
export function saveAwards(awards: Awards): boolean {
  return saveValue(storageKey, awards);
}
