import { z } from 'zod';
import {
  answerTimes,
  answerWays,
  defaultChallenge,
  namings,
  photoTimes,
  type ChallengeSettings,
} from './challenge';
import { loadValue, saveValue } from '../storage/saved-value';

const storageKey = 'duckdeck.challenge';

const challengeSchema = z.object({
  birds: z.string(),
  naming: z.enum(namings),
  answerBy: z.enum(answerWays),
  answerTime: z.literal(answerTimes),
  photoTime: z.literal(photoTimes),
});

/** The player's last ID challenge on this device, or the default one. */
export function loadChallenge(): ChallengeSettings {
  return loadValue(storageKey, challengeSchema) ?? defaultChallenge;
}

/** Saves the choices on this device. Returns false when the browser does not allow it. */
export function saveChallenge(settings: ChallengeSettings): boolean {
  return saveValue(storageKey, settings);
}
