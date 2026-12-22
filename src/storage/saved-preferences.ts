import { z } from 'zod';
import type { Level } from '../game/level';
import { defaultRoundLength, roundLengths, type RoundLength } from '../game/round';
import { loadValue, saveValue } from './saved-value';

const storageKey = 'duckdeck.preferences';

export interface Preferences {
  roundLength: RoundLength;
  /** An earlier level the player went back to, or null to play the highest unlocked one. */
  level: Level | null;
}

const preferencesSchema = z.object({
  roundLength: z.literal(roundLengths),
  level: z.literal([1, 2, 3, 4, 5]).nullable(),
});

/** The preferences saved on this device, or the defaults. */
export function loadPreferences(): Preferences {
  return (
    loadValue(storageKey, preferencesSchema) ?? { roundLength: defaultRoundLength, level: null }
  );
}

/** Saves the preferences on this device. Returns false when the browser does not allow it. */
export function savePreferences(preferences: Preferences): boolean {
  return saveValue(storageKey, preferences);
}
