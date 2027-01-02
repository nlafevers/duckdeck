import { z } from 'zod';
import type { StartingLevel } from '../engine/player';
import { defaultRoundLength, roundLengths, type RoundLength } from '../learning/round';
import { loadValue, saveValue } from '../storage/saved-value';

const storageKey = 'duckdeck.preferences';

export interface Preferences {
  roundLength: RoundLength;
  /** The answer to "How well do you know ducks?", or null before the player gave one. */
  startingLevel: StartingLevel | null;
  /** Whether typing suggests a name once the letters fit a single bird. */
  suggestNames: boolean;
  /** Whether to show badges and streaks. They count either way. */
  showRewards: boolean;
  /** Whether to leave out photos that are not on the device, also with a connection. */
  onlyDownloaded: boolean;
}

export const defaultPreferences: Preferences = {
  roundLength: defaultRoundLength,
  startingLevel: null,
  suggestNames: false,
  showRewards: true,
  onlyDownloaded: false,
};

/** Preferences saved by an earlier version lack the newer ones. */
const preferencesSchema = z.object({
  roundLength: z.literal(roundLengths),
  startingLevel: z.enum(['beginner', 'average', 'expert']).nullable().default(null),
  suggestNames: z.boolean().default(false),
  showRewards: z.boolean().default(true),
  onlyDownloaded: z.boolean().default(false),
});

/** The preferences saved on this device, or the defaults. */
export function loadPreferences(): Preferences {
  return loadValue(storageKey, preferencesSchema) ?? defaultPreferences;
}

/** Saves the preferences on this device. Returns false when the browser does not allow it. */
export function savePreferences(preferences: Preferences): boolean {
  return saveValue(storageKey, preferences);
}
