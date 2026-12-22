import type { Card, PackManifest, Taxon } from '../content/schema';
import type { Attempt } from './attempt';
import {
  lookAlikeDifficulty,
  newPlayer,
  updateRatings,
  type PlayerRating,
  type Rating,
} from './elo';
import { updateReview, type Review } from './review';

/** Photos count as recent for this many answers, which is two rounds. */
const recentAnswers = 20;

/** What the answer log says about the player, worked out again whenever it is needed. */
export interface Progress {
  player: PlayerRating;
  /** Ratings of the cards the player has answered, by card ID. */
  cards: ReadonlyMap<string, Rating>;
  /** Missed cards that should come back, by card ID. */
  reviews: ReadonlyMap<string, Review>;
  /** IDs of photos seen lately. */
  recentPhotos: ReadonlySet<string>;
}

export const noProgress: Progress = {
  player: newPlayer,
  cards: new Map(),
  reviews: new Map(),
  recentPhotos: new Set(),
};

/**
 * Replays the answer log, oldest answer first. Answers to cards that are no longer in any pack
 * are skipped, because their difficulty is unknown.
 */
export function replayAttempts(
  attempts: readonly Attempt[],
  manifests: readonly PackManifest[],
): Progress {
  const cardsById = new Map<string, Card>();
  const taxaById = new Map<string, Taxon>();
  for (const manifest of manifests) {
    for (const card of manifest.cards) cardsById.set(card.id, card);
    for (const taxon of manifest.taxa) taxaById.set(taxon.id, taxon);
  }

  let player = newPlayer;
  const cards = new Map<string, Rating>();
  const reviews = new Map<string, Review>();
  const photos: string[] = [];

  for (const attempt of attempts) {
    const card = cardsById.get(attempt.card);
    const taxon = taxaById.get(attempt.taxon);
    if (!card || !taxon) continue;

    const updated = updateRatings(
      player,
      cards.get(card.id) ?? { rating: card.rating, answers: 0 },
      {
        group: taxon.group,
        correct: attempt.correct,
        formatDifficulty: attempt.choices.some((id) => taxon.lookAlikes.includes(id))
          ? lookAlikeDifficulty
          : 0,
      },
    );
    player = updated.player;
    cards.set(card.id, updated.card);

    const review = updateReview(
      reviews.get(card.id),
      attempt.correct,
      Date.parse(attempt.answeredAt),
    );
    if (review) reviews.set(card.id, review);
    else reviews.delete(card.id);
    photos.push(card.photo);
  }

  return { player, cards, reviews, recentPhotos: new Set(photos.slice(-recentAnswers)) };
}
