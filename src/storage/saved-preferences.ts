import { z } from 'zod';
import { defaultRoundLength, roundLengths, type RoundLength } from '../game/round';
import { loadValue, saveValue } from './saved-value';

const storageKey = 'duckdeck.preferences';

export interface Preferences {
  roundLength: RoundLength;
}

const preferencesSchema = z.object({
  roundLength: z.literal(roundLengths),
});

/** The preferences saved on this device, or the defaults. */
export function loadPreferences(): Preferences {
  return loadValue(storageKey, preferencesSchema) ?? { roundLength: defaultRoundLength };
}

/** Saves the preferences on this device. Returns false when the browser does not allow it. */
export function savePreferences(preferences: Preferences): boolean {
  return saveValue(storageKey, preferences);
}
