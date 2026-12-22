import type { Card, Photo, Taxon } from '../content/schema';
import type { Deck } from './deck';
import { noProgress, type Progress } from './progress';
import { shuffle, type Random } from './random';
import { selectCards } from './selection';

/** Level 1 rules (DESIGN.md §2.2). */
export const roundLength = 10;
export const choiceCount = 4;

export interface Question {
  card: Card;
  photo: Photo;
  pack: string;
  packVersion: string;
  /** The right answer. */
  taxon: Taxon;
  /** The right answer and the wrong ones, in the order shown. */
  choices: Taxon[];
}

export interface AnsweredQuestion {
  question: Question;
  answer: Taxon;
}

export function isCorrect({ question, answer }: AnsweredQuestion): boolean {
  return answer.id === question.taxon.id;
}

/** Whether a deck has enough photos and species for a round. */
export function isPlayable({ taxa, photos }: Deck): boolean {
  return photos.length >= roundLength && taxa.length >= choiceCount;
}

export interface RoundOptions {
  /** What is known about the player. Left out for a new player. */
  progress?: Progress;
  /** The current time, in milliseconds since 1970. */
  now?: number;
  random?: Random;
}

/** Makes a round of questions that suit the player, each with a different photo. */
export function createRound(
  deck: Deck,
  { progress = noProgress, now = Date.now(), random = Math.random }: RoundOptions = {},
): Question[] {
  if (!isPlayable(deck)) throw new Error('The deck has too few photos or species for a round');
  return selectCards(deck, progress, roundLength, now, random).map(({ card, source, entry }) => ({
    card,
    photo: source.photo,
    pack: source.pack,
    packVersion: source.packVersion,
    taxon: entry.taxon,
    choices: drawChoices(entry.taxon, deck, random),
  }));
}

/**
 * At Level 1, wrong answers come from other species groups. The answer's own group fills in only
 * when the player's filters leave too few others. When the player asks for look-alikes from other
 * flyways, one of them takes the place of a wrong answer if the species has any.
 */
function drawChoices(taxon: Taxon, deck: Deck, random: Random): Taxon[] {
  const others = shuffle(
    deck.taxa.map((entry) => entry.taxon).filter(({ id }) => id !== taxon.id),
    random,
  );
  const lookAlikes = deck.distantLookAlikes.filter(({ id }) => taxon.lookAlikes.includes(id));
  const wrong = [
    ...shuffle(lookAlikes, random).slice(0, 1),
    ...others.filter(({ group }) => group !== taxon.group),
    ...others.filter(({ group }) => group === taxon.group),
  ].slice(0, choiceCount - 1);
  return shuffle([taxon, ...wrong], random);
}
