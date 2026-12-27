import type { Taxon } from '../content/schema';
import { listTraitValues, readTraits, type Traits } from '../content/traits';
import {
  noCorrections,
  type Asked,
  type Corrections,
  type EngineCard,
  type Limits,
  type SpeciesWay,
} from '../engine/difficulty';
import type { PlannedQuestion } from '../engine/learning-round';
import { scoreAnswer, type Outcome } from '../engine/points';
import type { Deck, DeckCard, DeckPhoto } from './deck';
import { shuffle, type Random } from './random';

export interface QuestionPart {
  asked: Asked;
  /** The answers offered, in the order shown: taxon IDs for the species. Empty when typing. */
  choices: readonly string[];
  /** The right answer. */
  expected: string;
}

/** One card and everything that the player is asked about it. */
export interface Question {
  card: EngineCard;
  source: DeckPhoto;
  /** The right species. */
  taxon: Taxon;
  /** The species to choose from, in the order shown. Empty when the player types the name. */
  choices: Taxon[];
  /** The species first, then anything else that the question asks. */
  parts: readonly QuestionPart[];
  /** What decides the points, together with the card and the parts. */
  corrections: Corrections;
}

const noLimits: Limits = { answerMs: null, photoMs: null };

export function limitsOf({ parts }: Pick<Question, 'parts'>): Limits {
  return parts[0]?.asked.limits ?? noLimits;
}

/** Help that the player took: a suggested name, or picking one of several birds that a name fits. */
export type Hint = 'suggestion' | 'which-one';

export type NamedTaxon = Pick<Taxon, 'id' | 'commonName'>;

/** What the player answered. */
export interface Response {
  /** Null when the player did not know. */
  species: NamedTaxon | null;
  /** Without the ones that the player did not know. */
  traits: Traits;
  /** Exactly what the player typed, or null when they picked from choices. */
  typed: string | null;
  hints: readonly Hint[];
}

export interface GradedPart extends QuestionPart {
  given: string | null;
  outcome: Outcome;
  /** In tenths. */
  points: number;
}

export interface AnsweredQuestion {
  question: Question;
  response: Response;
  parts: readonly GradedPart[];
  /** After a miss, a photo of the bird that the player named, if there is one. */
  comparedWith: DeckPhoto | null;
}

/** Turns a planned question into one that can be shown. */
export function createQuestion(
  { parts }: Pick<PlannedQuestion, 'parts'>,
  deckCard: DeckCard,
  deck: Pick<Deck, 'taxa' | 'distantLookAlikes' | 'corrections'>,
  random: Random,
): Question {
  const choices = parts.flatMap(({ asked: { way }, choiceCount }) =>
    choiceCount > 0 && way !== 'both'
      ? drawChoices(deckCard.taxon, way, choiceCount, deck, random)
      : [],
  );
  return buildQuestion(
    deckCard,
    parts.map(({ asked }) => asked),
    choices,
    deck.corrections,
  );
}

/** Puts a question together. Without choices, the player types the name of the species. */
export function buildQuestion(
  { card, source, taxon }: DeckCard,
  asked: readonly Asked[],
  choices: Taxon[],
  corrections: Corrections = noCorrections,
): Question {
  const known = readTraits(card.tags, taxon);
  const parts = asked.map((part): QuestionPart => {
    const { subject } = part;
    return subject === 'species'
      ? { asked: part, choices: choices.map(({ id }) => id), expected: taxon.id }
      : { asked: part, choices: listTraitValues(subject, taxon), expected: known[subject] ?? '' };
  });
  return { card, source, taxon, choices, parts, corrections };
}

/**
 * Wrong answers come from where the way of asking says, and then from the next best place when the
 * player's filters leave too few. When the player asks for look-alikes from other flyways, one of
 * them takes the place of a wrong answer if the species has any (D-027).
 */
export function drawChoices(
  taxon: Taxon,
  way: SpeciesWay,
  count: number,
  { taxa, distantLookAlikes }: Pick<Deck, 'taxa' | 'distantLookAlikes'>,
  random: Random,
): Taxon[] {
  const distant = distantLookAlikes.filter(({ id }) => taxon.lookAlikes.includes(id));
  const others = taxa.map((entry) => entry.taxon).filter(({ id }) => id !== taxon.id);

  /** Lower ranks are used first. */
  function rank(other: Taxon): number {
    const lookAlike = taxon.lookAlikes.includes(other.id);
    const sameGroup = other.group === taxon.group;
    if (way === 'unlike') return sameGroup || lookAlike ? 1 : 0;
    if (way === 'same-group') return sameGroup ? 0 : lookAlike ? 1 : 2;
    return lookAlike ? 0 : sameGroup ? 1 : 2;
  }

  const wrong = [
    ...shuffle(distant, random).slice(0, 1),
    ...shuffle(others, random).sort((a, b) => rank(a) - rank(b)),
  ].slice(0, count - 1);
  return shuffle([taxon, ...wrong], random);
}

export function toTenths(points: number): number {
  return Math.round(points * 10) / 10;
}

/**
 * The parts that a player who gave this answer about the species is asked. Only someone who named
 * the species can say which form of it a bird is (D-076).
 */
export function listAskedParts(
  { parts, taxon }: Pick<Question, 'parts' | 'taxon'>,
  species: NamedTaxon | null,
): QuestionPart[] {
  return parts.filter(({ asked }) => asked.subject !== 'form' || species?.id === taxon.id);
}

/** Judges every part of an answer on its own, and gives points for it (D-040). */
export function gradeResponse(
  question: Question,
  response: Response,
  comparedWith: DeckPhoto | null = null,
): AnsweredQuestion {
  const parts = listAskedParts(question, response.species).map((part): GradedPart => {
    const { asked, choices, expected } = part;
    const { subject } = asked;
    const given = (subject === 'species' ? response.species?.id : response.traits[subject]) ?? null;
    const outcome = given === null ? 'unknown' : given === expected ? 'right' : 'wrong';
    const scored = { asked, choiceCount: choices.length, outcome } as const;
    return {
      ...part,
      given,
      outcome,
      points: toTenths(scoreAnswer(question.card, [scored], question.corrections)),
    };
  });
  return { question, response, parts, comparedWith };
}

/** Adds up points without leaving traces of rounding, such as 0.30000000000000004. */
export function sumPoints(parts: readonly { points: number }[]): number {
  return toTenths(parts.reduce((sum, { points }) => sum + points, 0));
}

/** Whether every part of the answer is right. */
export function isCorrect({ parts }: AnsweredQuestion): boolean {
  return parts.every(({ outcome }) => outcome === 'right');
}

/** Whether some parts of the answer are right, but not all. */
export function isPartlyRight(answered: AnsweredQuestion): boolean {
  return !isCorrect(answered) && answered.parts.some(({ outcome }) => outcome === 'right');
}

export function knowsSpecies({ question, response }: AnsweredQuestion): boolean {
  return response.species?.id === question.taxon.id;
}
