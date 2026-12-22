import { buildLearningDeck } from '../engine/learning-deck';
import { planLearningRound } from '../engine/learning-round';
import { createPlayer, type Player } from '../engine/player';
import { toEngineCard, type Deck } from './deck';
import { createQuestion, type Question } from './question';
import type { Random } from './random';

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
  /** What is known about the player. Left out for a new player. */
  player?: Player;
  /** Whether typing suggests a name once the letters fit a single bird. */
  suggestNames?: boolean;
  /** Whether to fill the round even when the player has outgrown the birds. */
  practiceAnyway?: boolean;
  /** The current time, in milliseconds since 1970. */
  now?: number;
  random?: Random;
}

export interface Round {
  questions: Question[];
  /**
   * Whether learning mode has too little left to teach with these birds. The round then holds only
   * birds that are due for review, and may be empty, unless the player practices anyway.
   */
  outgrown: boolean;
}

/** Makes a round of questions that suit the player, each with a different photo. */
export function createRound(
  deck: Deck,
  {
    length = defaultRoundLength,
    player = createPlayer(),
    suggestNames = false,
    practiceAnyway = false,
    now = Date.now(),
    random = Math.random,
  }: RoundOptions = {},
): Round {
  if (!isPlayable(deck, length)) {
    throw new Error('The deck has too few photos or species for a round');
  }
  const { taxa, distantLookAlikes } = deck;
  const birds = new Map(taxa.map(({ taxon }) => [taxon.id, taxon]));
  const sources = new Map(deck.photos.map((source) => [source.photo.id, source]));
  const cards = deck.photos.flatMap((source) => {
    const taxon = birds.get(source.photo.taxon);
    return taxon ? source.cards.map((card) => toEngineCard(card, source.photo, taxon)) : [];
  });

  const learningDeck = buildLearningDeck({ taxa, cards, distantLookAlikes }, { suggestNames });
  const plan = planLearningRound(learningDeck, player, {
    count: length,
    now,
    random,
    practiceAnyway,
  });
  const questions = plan.questions.flatMap((planned) => {
    const source = sources.get(planned.card.photo);
    const taxon = birds.get(planned.card.taxon.id);
    return source && taxon ? [createQuestion(planned, { source, taxon }, deck, random)] : [];
  });
  return { questions, outgrown: plan.outgrown };
}
