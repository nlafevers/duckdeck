import type { Subject } from '../content/traits';
import { luckyGuess } from './chance';
import type { Asked } from './difficulty';

/** What a player answered about one subject. */
export interface AnsweredPart {
  asked: Asked;
  /** The answers to choose from: taxon IDs for the species. Empty when the player typed. */
  choices: readonly string[];
  /** The player's answer, or null for "I don't know" and when time ran out. */
  given: string | null;
  right: boolean;
}

/** One answer, with what the engine needs to learn from it. */
export interface Answer {
  /** The card's ID. */
  card: string;
  /** Only learning mode changes skill and difficulty (D-041). */
  mode: 'learning' | 'challenge';
  /** The photo of another bird that the player saw beside this one after a miss. */
  comparedWith?: string | null;
  /** Milliseconds since 1970. */
  answeredAt: number;
  /** Empty for a bird in a hunt that the player did not have to name. */
  parts: readonly AnsweredPart[];
  /**
   * In a hunt, whether the player was right to fire or hold. A bad shot sends the bird to learning
   * mode, but holding on a legal bird does not, because a careful hunter may do so.
   */
  harvest?: 'right' | 'passed-up' | 'bad-shot';
}

/** The chance that a blind guess was right. Players who say that they do not know did not guess. */
export function guessOf({ choices, given }: AnsweredPart): number {
  return given === null ? 0 : luckyGuess(choices.length);
}

export function isAbout(subject: Subject) {
  return ({ asked }: AnsweredPart) => asked.subject === subject;
}
