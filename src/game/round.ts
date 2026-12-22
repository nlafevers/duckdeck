import type { Card, Photo, Taxon } from '../content/schema';
import type { Deck, DeckPhoto } from './deck';
import { pickWeighted, shuffle, type Random } from './random';

/** Level 1 rules (DESIGN.md §2.2). */
export const roundLength = 10;
export const choiceCount = 4;

/** A species appears no more often than this, unless the deck is too small to fill the round. */
const maxCardsPerTaxon = 2;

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

/** Draws a round of questions, each with a different photo. */
export function createRound(deck: Deck, random: Random = Math.random): Question[] {
  if (!isPlayable(deck)) throw new Error('The deck has too few photos or species for a round');
  const taxa = new Map(deck.taxa.map(({ taxon }) => [taxon.id, taxon]));
  return drawPhotos(deck, random).map(({ photo, cards, pack, packVersion }) => {
    const taxon = taxa.get(photo.taxon);
    const [card] = shuffle(cards, random);
    if (!taxon || !card) throw new Error(`Photo ${photo.id} has no taxon or no card`);
    return { card, photo, pack, packVersion, taxon, choices: drawChoices(taxon, deck, random) };
  });
}

/** Draws a species for each card, common ones more often, and then one of its photos. */
function drawPhotos({ taxa, photos }: Deck, random: Random): DeckPhoto[] {
  const species = taxa.map(({ taxon, weight }) => ({
    weight,
    drawn: 0,
    photos: shuffle(
      photos.filter(({ photo }) => photo.taxon === taxon.id),
      random,
    ),
  }));

  const round: DeckPhoto[] = [];
  while (round.length < roundLength) {
    const left = species.filter((entry) => entry.photos.length > 0);
    const preferred = left.filter(({ drawn }) => drawn < maxCardsPerTaxon);
    const next = pickWeighted(preferred.length > 0 ? preferred : left, random);
    const photo = next?.photos.pop();
    if (!next || !photo) throw new Error('The deck ran out of photos');
    next.drawn += 1;
    round.push(photo);
  }
  // Common species tend to be drawn first, so mix the order.
  return shuffle(round, random);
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
