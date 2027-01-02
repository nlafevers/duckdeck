import { z } from 'zod';
import { dailyRoundSchema } from './protocol';
import { loadValue, saveValue } from '../storage/saved-value';

const storageKey = 'duckdeck.daily';

const savedDailySchema = z.object({
  round: dailyRoundSchema,
  /** The name under which the answers were sent to the leaderboard, or null. */
  sentAs: z.string().nullable(),
});
export type SavedDaily = z.infer<typeof savedDailySchema>;

/** The last daily challenge that this device loaded, or null. */
export function loadDaily(): SavedDaily | null {
  return loadValue(storageKey, savedDailySchema);
}

/** Saves the challenge on this device. Returns false when the browser does not allow it. */
export function saveDaily(daily: SavedDaily): boolean {
  return saveValue(storageKey, daily);
}
