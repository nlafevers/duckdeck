import { z } from 'zod';
import {
  answerWays,
  defaultChallenge,
  namings,
  times,
  type ChallengeSettings,
} from '../game/challenge';
import { loadValue, saveValue } from './saved-value';

const storageKey = 'duckdeck.challenge';

const challengeSchema = z.object({
  birds: z.string(),
  naming: z.enum(namings),
  answerBy: z.enum(answerWays),
  time: z.enum(times),
});

/** The player's last ID challenge on this device, or the default one. */
export function loadChallenge(): ChallengeSettings {
  return loadValue(storageKey, challengeSchema) ?? defaultChallenge;
}

/** Saves the choices on this device. Returns false when the browser does not allow it. */
export function saveChallenge(settings: ChallengeSettings): boolean {
  return saveValue(storageKey, settings);
}
