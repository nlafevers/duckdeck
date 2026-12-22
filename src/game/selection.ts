import type { Card } from '../content/schema';
import type { Deck, DeckPhoto, DeckTaxon } from './deck';
import { chanceOfSuccess, lookAlikeDifficulty, skillIn } from './elo';
import type { Progress } from './progress';
import { pickWeighted, shuffle, type Random } from './random';

/** Chances of a right answer that a card should have for this player. */
export interface Band {
  from: number;
  to: number;
}

/** Hard enough to learn from, and easy enough to stay fun (DESIGN.md §4.3). */
export const targetBand: Band = { from: 0.75, to: 0.85 };
const confidenceBand: Band = { from: 0.9, to: 1 };
const stretchBand: Band = { from: 0.5, to: 0.65 };

const maxReviews = 2;

/** A species appears no more often than this, unless the deck is too small to fill the round. */
const maxCardsPerTaxon = 2;

/** When fewer cards than this fit a band, the ones closest to it join in, for variety. */
const minimumPool = 5;

export interface SelectedCard {
  card: Card;
  source: DeckPhoto;
  entry: DeckTaxon;
  /** The player's expected chance of a right answer. */
  chance: number;
}

/** Chooses the cards of a round for this player, each with a different photo. */
export function selectCards(
  deck: Deck,
  progress: Progress,
  count: number,
  now: number,
  random: Random,
): SelectedCard[] {
  const candidates = shuffle(listCandidates(deck, progress), random);
  const round: SelectedCard[] = [];

  function isUnused({ source }: SelectedCard): boolean {
    return round.every((chosen) => chosen.source !== source);
  }
  function isUnderLimit({ entry }: SelectedCard): boolean {
    return round.filter((chosen) => chosen.entry === entry).length < maxCardsPerTaxon;
  }
  function isNotRecent({ source }: SelectedCard): boolean {
    return !progress.recentPhotos.has(source.photo.id);
  }

  // Newly missed cards come first, and then those that have waited longest.
  const due = candidates
    .flatMap((candidate) => {
      const review = progress.reviews.get(candidate.card.id);
      return review && review.due <= now ? [{ candidate, review }] : [];
    })
    .sort((a, b) => a.review.step - b.review.step || a.review.due - b.review.due);
  for (const { candidate } of due) {
    if (round.length === Math.min(maxReviews, count)) break;
    if (isUnused(candidate) && isUnderLimit(candidate)) round.push(candidate);
  }

  for (const band of [confidenceBand, stretchBand]) {
    if (round.length < count) add(band);
  }
  while (round.length < count) add(targetBand);

  function add(band: Band) {
    const unused = candidates.filter(isUnused);
    // Give up the preferences one by one when the deck is too small to meet them.
    const underLimit = unused.filter(isUnderLimit);
    const open = [underLimit.filter(isNotRecent), underLimit, unused].find(
      (cards) => cards.length > 0,
    );
    const chosen = open && pickFrom(nearest(open, band), random);
    if (!chosen) throw new Error('The deck ran out of photos');
    round.push(chosen);
  }

  return shuffle(round, random);
}

function listCandidates(deck: Deck, { player, cards }: Progress): SelectedCard[] {
  const taxa = new Map(deck.taxa.map((entry) => [entry.taxon.id, entry]));
  return deck.photos.flatMap((source) => {
    const entry = taxa.get(source.photo.taxon);
    if (!entry) return [];
    const { taxon } = entry;
    const skill = skillIn(player, taxon.group);
    const facesLookAlike = deck.distantLookAlikes.some(({ id }) => taxon.lookAlikes.includes(id));
    const formatDifficulty = facesLookAlike ? lookAlikeDifficulty : 0;
    return source.cards.map((card) => {
      const rating = cards.get(card.id)?.rating ?? card.rating;
      return { card, source, entry, chance: chanceOfSuccess(skill, rating + formatDifficulty) };
    });
  });
}

/** The cards inside the band, or the closest ones when too few are inside. */
function nearest(cards: readonly SelectedCard[], { from, to }: Band): SelectedCard[] {
  const distances = cards
    .map((card) => ({ card, distance: Math.max(from - card.chance, card.chance - to, 0) }))
    .sort((a, b) => a.distance - b.distance);
  const limit = distances[Math.min(minimumPool, distances.length) - 1]?.distance ?? 0;
  return distances.filter(({ distance }) => distance <= limit).map(({ card }) => card);
}

/** Picks a species by its weight, and then one of its cards. */
function pickFrom(cards: readonly SelectedCard[], random: Random): SelectedCard | undefined {
  const entry = pickWeighted([...new Set(cards.map((card) => card.entry))], random);
  return shuffle(
    cards.filter((card) => card.entry === entry),
    random,
  )[0];
}
