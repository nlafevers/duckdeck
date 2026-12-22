import type { Card, Photo, Taxon } from '../content/schema';
import { readTraits, traits, type Traits } from '../content/traits';
import type { Deck, DeckPhoto } from './deck';
import { questionTypes, type AnswerRules, type QuestionType } from './difficulty';
import { shuffle, type Random } from './random';

export interface Question {
  card: Card;
  photo: Photo;
  pack: string;
  packVersion: string;
  /** What the question asks. */
  type: QuestionType;
  /** The right species. */
  taxon: Taxon;
  /** The right answers about the traits that the question asks for. */
  traits: Traits;
  /** Whether the player picks one of the choices or types a name. */
  format: 'choice' | 'typed';
  /** The right species and the wrong ones, in the order shown. Empty when the player types. */
  choices: Taxon[];
  /** Every species that typing can suggest. */
  names: readonly Taxon[];
  timeLimitMs: number | null;
  /** How hard the question is, on the scale of player ratings. */
  difficulty: number;
}

/** Extra time against the clock when a question also asks about traits. */
const extraTimeMs = 10_000;

export interface AnsweredQuestion {
  question: Question;
  /** The species, or null when the player did not know, or ran out of time. */
  answer: Taxon | null;
  /** The player's answers about traits, as far as the question asked and they answered. */
  traits: Traits;
}

export function knowsSpecies({ question, answer }: Omit<AnsweredQuestion, 'traits'>): boolean {
  return answer?.id === question.taxon.id;
}

/** Whether every part of the answer is right. */
export function isCorrect(answered: AnsweredQuestion): boolean {
  const right = answered.question.traits;
  return knowsSpecies(answered) && traits.every((trait) => right[trait] === answered.traits[trait]);
}

/** Asks about one card. */
export function createQuestion(
  card: Card,
  { source, taxon }: { source: DeckPhoto; taxon: Taxon },
  type: QuestionType,
  rules: AnswerRules,
  difficulty: number,
  deck: Deck,
  random: Random,
): Question {
  const known = readTraits(source.photo.tags, taxon);
  const asked = questionTypes[type];
  const right = traits.filter((trait) => asked.some((subject) => subject === trait));
  return {
    card,
    photo: source.photo,
    pack: source.pack,
    packVersion: source.packVersion,
    type,
    taxon,
    traits: Object.fromEntries(right.map((trait) => [trait, known[trait]])),
    format: rules.format,
    choices: drawChoices(taxon, rules, deck, random),
    names: [...deck.taxa.map((entry) => entry.taxon), ...deck.distantLookAlikes],
    timeLimitMs:
      rules.timeLimitMs === null || right.length === 0
        ? rules.timeLimitMs
        : rules.timeLimitMs + extraTimeMs,
    difficulty,
  };
}

/**
 * Wrong answers come from where the answer type says, and then from the next best place when the
 * player's filters leave too few. When the player asks for look-alikes from other flyways, one of
 * them takes the place of a wrong answer if the species has any (D-027).
 */
export function drawChoices(
  taxon: Taxon,
  { type, format, choiceCount }: AnswerRules,
  deck: Deck,
  random: Random,
): Taxon[] {
  if (format === 'typed') return [];
  const distant = deck.distantLookAlikes.filter(({ id }) => taxon.lookAlikes.includes(id));
  const others = deck.taxa.map((entry) => entry.taxon).filter(({ id }) => id !== taxon.id);

  /** Lower ranks are used first. */
  function rank(other: Taxon): number {
    const lookAlike = taxon.lookAlikes.includes(other.id);
    const sameGroup = other.group === taxon.group;
    if (type === 'unlike') return sameGroup || lookAlike ? 1 : 0;
    if (type === 'same-group') return sameGroup ? 0 : lookAlike ? 1 : 2;
    return lookAlike ? 0 : sameGroup ? 1 : 2;
  }

  const wrong = [
    ...shuffle(distant, random).slice(0, 1),
    ...shuffle(others, random).sort((a, b) => rank(a) - rank(b)),
  ].slice(0, choiceCount - 1);
  return shuffle([taxon, ...wrong], random);
}
