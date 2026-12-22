import type { Card, Photo, Taxon } from '../content/schema';
import type { Deck, DeckPhoto } from './deck';
import { rulesOf, type Level } from './level';
import { shuffle, type Random } from './random';

export interface Question {
  card: Card;
  photo: Photo;
  pack: string;
  packVersion: string;
  /** The right answer. */
  taxon: Taxon;
  level: Level;
  /** Whether the player picks one of the choices or types a name. */
  format: 'choice' | 'typed';
  /** The right answer and the wrong ones, in the order shown. Empty when the player types. */
  choices: Taxon[];
  /** Every species that typing can suggest. */
  names: readonly Taxon[];
  timeLimitMs: number | null;
}

export interface AnsweredQuestion {
  question: Question;
  /** Null when the player did not know, or ran out of time. */
  answer: Taxon | null;
}

export function isCorrect({ question, answer }: AnsweredQuestion): boolean {
  return answer?.id === question.taxon.id;
}

/** Asks about one card in the way of a level. */
export function createQuestion(
  card: Card,
  source: DeckPhoto,
  taxon: Taxon,
  level: Level,
  deck: Deck,
  random: Random,
): Question {
  const { typedShare, timeLimitMs } = rulesOf(level);
  const typed = random() < typedShare;
  return {
    card,
    photo: source.photo,
    pack: source.pack,
    packVersion: source.packVersion,
    taxon,
    level,
    format: typed ? 'typed' : 'choice',
    choices: typed ? [] : drawChoices(taxon, level, deck, random),
    names: [...deck.taxa.map((entry) => entry.taxon), ...deck.distantLookAlikes],
    timeLimitMs,
  };
}

/**
 * Wrong answers come from where the level's rules say, and then from the next best place when the
 * player's filters leave too few. When the player asks for look-alikes from other flyways, one of
 * them takes the place of a wrong answer if the species has any (D-027).
 */
function drawChoices(taxon: Taxon, level: Level, deck: Deck, random: Random): Taxon[] {
  const { choiceCount, wrongAnswers } = rulesOf(level);
  const distant = deck.distantLookAlikes.filter(({ id }) => taxon.lookAlikes.includes(id));
  const others = deck.taxa.map((entry) => entry.taxon).filter(({ id }) => id !== taxon.id);

  /** Lower ranks are used first. */
  function rank(other: Taxon): number {
    const lookAlike = taxon.lookAlikes.includes(other.id);
    const sameGroup = other.group === taxon.group;
    switch (wrongAnswers) {
      case 'other-groups':
        return sameGroup || lookAlike ? 1 : 0;
      case 'same-group':
        return sameGroup ? 0 : lookAlike ? 1 : 2;
      case 'look-alikes':
        return lookAlike ? 0 : sameGroup ? 1 : 2;
    }
  }

  const wrong = [
    ...shuffle(distant, random).slice(0, 1),
    ...shuffle(others, random).sort((a, b) => rank(a) - rank(b)),
  ].slice(0, choiceCount - 1);
  return shuffle([taxon, ...wrong], random);
}

/* Points that the way of asking adds to a card's rating (DESIGN.md §4, D-034). */
const similarPoints = 75;
const manyChoicesPoints = 50;
const typedPoints = 200;
const timedPoints = 50;

/** With more choices than this, a lucky guess is unlikely. */
const fewChoices = 4;

/** How much harder the way of asking makes a card. */
export function formatDifficulty({
  taxon,
  format,
  choices,
  timeLimitMs,
}: Pick<Question, 'taxon' | 'format' | 'timeLimitMs'> & {
  choices: readonly Pick<Taxon, 'id' | 'group'>[];
}): number {
  const similar = choices.some(
    ({ id, group }) => id !== taxon.id && (group === taxon.group || taxon.lookAlikes.includes(id)),
  );
  return (
    (format === 'typed' ? typedPoints : 0) +
    (similar ? similarPoints : 0) +
    (choices.length > fewChoices ? manyChoicesPoints : 0) +
    (timeLimitMs === null ? 0 : timedPoints)
  );
}
