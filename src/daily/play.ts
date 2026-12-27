import type { Taxon } from '../content/schema';
import type { Corrections } from '../engine/difficulty';
import { listPoints, namedSpecies, type Attempt } from '../game/attempt';
import { listDeckCards, type Deck } from '../game/deck';
import { buildQuestion, sumPoints, type Question } from '../game/question';
import { dailyAnswerMs, dailyBirdSet, type DailyAnswers, type DailyRound } from './protocol';

/* The app's side of the daily challenge (D-103). Answers are kept like those of an ID challenge. */

/**
 * The questions of a round, with photos from the app's own packs. Null when the packs lack one of
 * them, because the app is older or newer than the round.
 */
export function toQuestions(
  { questions }: DailyRound,
  deck: Pick<Deck, 'taxa' | 'photos'>,
  corrections: Corrections,
): Question[] | null {
  const cards = new Map(listDeckCards(deck).map((entry) => [entry.card.id, entry]));
  const taxa = new Map(deck.taxa.map(({ taxon }) => [taxon.id, taxon]));
  const limits = { answerMs: dailyAnswerMs, photoMs: null };
  const found = questions.flatMap(({ card, way, choices }) => {
    const entry = cards.get(card);
    const birds = choices.flatMap((id): Taxon[] => {
      const taxon = taxa.get(id);
      return taxon ? [taxon] : [];
    });
    if (!entry || birds.length !== choices.length) return [];
    return [buildQuestion(entry, [{ subject: 'species', way, limits }], birds, corrections)];
  });
  return found.length === questions.length ? found : null;
}

export interface DailyProgress {
  /** The player's first answer to each question, or null while there is none. */
  answers: readonly (Attempt | null)[];
  answered: number;
  isDone: boolean;
  /** How many birds the player named right. */
  right: number;
  points: number;
}

/** What the player has done in a round, on any of their devices. Answers are oldest first. */
export function measureDaily(round: DailyRound, attempts: readonly Attempt[]): DailyProgress {
  const own = attempts.filter((attempt) => attempt.round === round.id);
  const answers = round.questions.map(({ card }) => own.find((a) => a.card === card) ?? null);
  const given = answers.filter((answer) => answer !== null);
  return {
    answers,
    answered: given.length,
    isDone: given.length === answers.length,
    right: given.filter(namedSpecies).length,
    points: sumPoints(given.flatMap(listPoints)),
  };
}

/** The bird that the player named, or null when they did not know. */
export function namedBird(attempt: Attempt): string | null {
  if (!('parts' in attempt)) return attempt.answer;
  return attempt.parts.find(({ subject }) => subject === 'species')?.given ?? null;
}

/** What the leaderboard needs. */
export function toDailyAnswers({ date }: DailyRound, { answers }: DailyProgress): DailyAnswers {
  return { date, answers: answers.map((attempt) => attempt && namedBird(attempt)) };
}

export function isDaily(birdSet: string | null): boolean {
  return birdSet === dailyBirdSet;
}
