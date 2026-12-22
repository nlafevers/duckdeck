import type { Deck } from './deck';
import type { Level } from './level';
import { noProgress, type Progress } from './progress';
import type { Question } from './question';
import type { Random } from './random';
import { selectQuestions } from './selection';

/** The round lengths that players can choose from (D-032). */
export const roundLengths = [5, 10, 20] as const;
export type RoundLength = (typeof roundLengths)[number];
export const defaultRoundLength: RoundLength = 10;

/** With fewer species than this, the choices would give the answer away. */
const minimumSpecies = 4;

/** Whether a deck has enough photos and species for a round of this many cards. */
export function isPlayable({ taxa, photos }: Deck, length: number): boolean {
  return photos.length >= length && taxa.length >= minimumSpecies;
}

export interface RoundOptions {
  length?: RoundLength;
  level?: Level;
  /** What is known about the player. Left out for a new player. */
  progress?: Progress;
  /** The current time, in milliseconds since 1970. */
  now?: number;
  random?: Random;
}

/** Makes a round of questions that suit the player, each with a different photo. */
export function createRound(
  deck: Deck,
  {
    length = defaultRoundLength,
    level = 1,
    progress = noProgress,
    now = Date.now(),
    random = Math.random,
  }: RoundOptions = {},
): Question[] {
  if (!isPlayable(deck, length)) {
    throw new Error('The deck has too few photos or species for a round');
  }
  return selectQuestions(deck, progress, { count: length, level, now, random });
}
