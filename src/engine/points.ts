import { chanceOfRight, gapForChance, luckyGuess } from './chance';
import {
  noCorrections,
  rateDifficulty,
  rateQuestion,
  type Asked,
  type Corrections,
  type EngineCard,
} from './difficulty';

/*
 * Points in learning mode (DESIGN.md §4.7, D-040). A right answer earns 1 divided by the chance
 * that a typical player gets it right.
 */

/**
 * The typical player is a yardstick, not a measurement: someone who gets the average card, which is
 * zero on the scale, right 80% of the time with four choices from the same group.
 */
const typicalChance = 0.8;
const typicalChoices = 4;

export type Outcome = 'right' | 'wrong' | 'unknown';

export interface ScoredPart {
  asked: Asked;
  /** How many answers there were to choose from, or 0 when the player typed. */
  choiceCount: number;
  /** `unknown` when the player chose "I don't know". */
  outcome: Outcome;
}

/** The question that the typical player's 80% is defined by. */
const typicalQuestion: Asked = { subject: 'species', way: 'same-group' };

/** The chance that the typical player gets something of this difficulty right. */
export function typicalChanceAt(
  difficulty: number,
  choiceCount: number,
  corrections: Corrections = noCorrections,
): number {
  const skill =
    gapForChance(typicalChance, luckyGuess(typicalChoices)) +
    rateQuestion(typicalQuestion, corrections).value;
  return chanceOfRight(skill - difficulty, luckyGuess(choiceCount));
}

/** What a right answer to one part of a question is worth. */
export function worthOf(
  card: EngineCard,
  { asked, choiceCount }: Omit<ScoredPart, 'outcome'>,
  corrections: Corrections = noCorrections,
): number {
  const { value } = rateDifficulty(card, asked, corrections);
  return 1 / typicalChanceAt(value, choiceCount, corrections);
}

/**
 * The points for an answer. Each part is scored on its own. "I don't know" earns what a blind guess
 * would earn on average, so that guessing has no advantage.
 */
export function scoreAnswer(
  card: EngineCard,
  parts: readonly ScoredPart[],
  corrections: Corrections = noCorrections,
): number {
  return parts.reduce((total, part) => {
    if (part.outcome === 'wrong') return total;
    const worth = worthOf(card, part, corrections);
    return total + (part.outcome === 'right' ? worth : worth * luckyGuess(part.choiceCount));
  }, 0);
}
