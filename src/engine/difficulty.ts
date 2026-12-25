import type { Crop, PhotoTags, Taxon } from '../content/schema';
import { readTraits, traits, type Subject } from '../content/traits';
import { sum, type Estimate } from './estimate';
import { guessBird, guessQuestion, guessView, lookOf } from './first-guesses';

/*
 * What a card demands (DESIGN.md §4.2, D-037): the sum of bird, view, photo, and question, each
 * rated once for every subject. The parts start with first guesses, and `Corrections` holds what
 * many players' answers have changed about them (see fit.ts).
 */

/** A photo, or part of one, with everything that its difficulty depends on. */
export interface EngineCard {
  id: string;
  photo: string;
  taxon: Pick<Taxon, 'id' | 'group' | 'hasEclipse' | 'forms' | 'confusion' | 'lookAlikes'>;
  tags: PhotoTags;
  /** Null shows the whole photo. */
  crop: Crop | null;
}

/** How a player names the species. */
export type SpeciesWay =
  'unlike' | 'same-group' | 'look-alikes' | 'typed' | 'typed-with-suggestions';

/** How much time the player has, in milliseconds. Null is as long as they like. */
export interface Limits {
  answerMs: number | null;
  /** How long the photo shows. A second or two is called a flush. */
  photoMs: number | null;
}

/** One subject that a question asks about, and how. */
export interface Asked {
  subject: Subject;
  /** `both` offers every possible answer about the form, sex, age, or eclipse plumage. */
  way: SpeciesWay | 'both';
  /** Left out when the player can take as long as they like. */
  limits?: Limits;
}

export const difficultyParts = ['bird', 'view', 'photo', 'question'] as const;
export type DifficultyPart = (typeof difficultyParts)[number];

/**
 * How far off first guesses are, as variances. Together they put the average card about one step
 * off, as assumed in D-037.
 */
export const firstGuessVariance: Record<DifficultyPart, number> = {
  bird: 0.3,
  view: 0.2,
  photo: 0.4,
  question: 0.1,
};

/** What to add to the first guess of each part, by the keys from `partKeys`. */
export type Corrections = Record<DifficultyPart, ReadonlyMap<string, Estimate>>;

export const noCorrections: Corrections = {
  bird: new Map(),
  view: new Map(),
  photo: new Map(),
  question: new Map(),
};

function questionKey({ subject, way, limits }: Asked): string {
  const { answerMs = null, photoMs = null } = limits ?? {};
  const answer = answerMs === null ? '' : `/answer-${String(answerMs)}`;
  const photo = photoMs === null ? '' : `/photo-${String(photoMs)}`;
  return `${subject}:${way}${answer}${photo}`;
}

/** Names each part of a card's difficulty. Cards that share a part share its key. */
export function partKeys(
  { photo, taxon, tags }: EngineCard,
  asked: Asked,
): Record<DifficultyPart, string> {
  const { subject } = asked;
  return {
    bird: `${subject}:${taxon.id}/${lookOf(tags)}`,
    view: `${subject}:${tags.pose}/${tags.view}/${tags.light}/${tags.distance}`,
    photo: `${subject}:${photo}`,
    question: questionKey(asked),
  };
}

/** What the tags say about each part (see first-guesses.ts). Nothing is known about the photo's own part. */
export function firstGuess(
  { taxon, tags, crop }: EngineCard,
  asked: Asked,
): Record<DifficultyPart, number> {
  const { subject } = asked;
  return {
    bird: guessBird(tags, taxon, subject),
    view: guessView(tags, crop, subject),
    photo: 0,
    question: guessQuestion(asked),
  };
}

function rate(
  part: DifficultyPart,
  key: string,
  guess: number,
  corrections: Corrections,
): Estimate {
  const correction = corrections[part].get(key);
  return {
    value: guess + (correction?.value ?? 0),
    variance: correction?.variance ?? firstGuessVariance[part],
  };
}

/** How much a way of asking adds to the difficulty of any card. */
export function rateQuestion(asked: Asked, corrections: Corrections = noCorrections): Estimate {
  return rate('question', questionKey(asked), guessQuestion(asked), corrections);
}

/** How hard it is to answer one part of a question about a card. */
export function rateDifficulty(
  card: EngineCard,
  asked: Asked,
  corrections: Corrections = noCorrections,
): Estimate {
  const keys = partKeys(card, asked);
  const guesses = firstGuess(card, asked);
  return sum(difficultyParts.map((part) => rate(part, keys[part], guesses[part], corrections)));
}

/** The subjects that a photo's tags settle. A question can ask only about these. */
export function knownSubjects({ tags, taxon }: EngineCard): Subject[] {
  const known = readTraits(tags, taxon);
  return ['species', ...traits.filter((trait) => known[trait] !== undefined)];
}
