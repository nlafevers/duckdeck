import type { Card, PackManifest, Photo, Taxon } from '../content/schema';
import { shuffle, type Random } from './shuffle';

/** Level 1 rules (DESIGN.md §2.2). */
export const roundLength = 10;
export const choiceCount = 4;

/** A species appears no more often than this, unless the pack is too small to fill the round. */
const maxCardsPerTaxon = 2;

export interface Question {
  card: Card;
  photo: Photo;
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

/** Draws a round of questions, each with a different photo. */
export function createRound(manifest: PackManifest, random: Random = Math.random): Question[] {
  const taxa = new Map(manifest.taxa.map((taxon) => [taxon.id, taxon]));
  return drawPhotos(manifest, random).map((photo) => {
    const taxon = taxa.get(photo.taxon);
    const [card] = shuffle(
      manifest.cards.filter((candidate) => candidate.photo === photo.id),
      random,
    );
    if (!taxon || !card) throw new Error(`Photo ${photo.id} has no taxon or no card`);
    return { card, photo, taxon, choices: drawChoices(taxon, manifest.taxa, random) };
  });
}

function drawPhotos({ photos, cards }: PackManifest, random: Random): Photo[] {
  const withCards = new Set(cards.map((card) => card.photo));
  const drawn: Photo[] = [];
  const surplus: Photo[] = [];
  const perTaxon = new Map<string, number>();

  for (const photo of shuffle(
    photos.filter(({ id }) => withCards.has(id)),
    random,
  )) {
    const count = perTaxon.get(photo.taxon) ?? 0;
    perTaxon.set(photo.taxon, count + 1);
    (count < maxCardsPerTaxon ? drawn : surplus).push(photo);
  }

  const round = [...drawn, ...surplus].slice(0, roundLength);
  if (round.length < roundLength) {
    throw new Error(`A round needs ${String(roundLength)} photos, and the pack has fewer`);
  }
  return round;
}

/** At Level 1, wrong answers come only from other species groups. */
function drawChoices(taxon: Taxon, taxa: readonly Taxon[], random: Random): Taxon[] {
  const others = taxa.filter(({ group }) => group !== taxon.group);
  const wrong = shuffle(others, random).slice(0, choiceCount - 1);
  if (wrong.length < choiceCount - 1) {
    throw new Error(`Taxon ${taxon.id}: too few species from other groups to choose from`);
  }
  return shuffle([taxon, ...wrong], random);
}
