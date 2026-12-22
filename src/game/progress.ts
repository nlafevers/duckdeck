import type { Card, PackManifest, Taxon } from '../content/schema';
import type { Attempt } from './attempt';
import { photoPoints, questionPoints } from './difficulty';
import { newPlayer, updateRatings, type PlayerRating, type Rating } from './elo';
import { updateReview, type Review } from './review';

/** Photos count as recent for this many answers, which is two rounds of 10. */
const recentAnswers = 20;

/** The form comes from this many answers, which is about three rounds of 10. */
const formAnswers = 30;

/** Added to the number of answers, so that the first few cannot change the form much. */
const formCaution = 10;

/** How every question was asked before the log said so. */
const firstFormat = { type: 'species', format: 'choice', timeLimitMs: null } as const;

/** What the answer log says about the player, worked out again whenever it is needed. */
export interface Progress {
  player: PlayerRating;
  /** How much harder than their starting ratings the cards have proved, by card ID. */
  cards: ReadonlyMap<string, Rating>;
  /** Missed cards that should come back, by card ID. */
  reviews: ReadonlyMap<string, Review>;
  /** IDs of photos seen lately. */
  recentPhotos: ReadonlySet<string>;
  /** How much better the player did lately than expected, as a share of answers. */
  form: number;
}

export const noProgress: Progress = {
  player: newPlayer,
  cards: new Map(),
  reviews: new Map(),
  recentPhotos: new Set(),
  form: 0,
};

/**
 * Replays the answer log, oldest answer first. Answers to cards that are no longer in any pack
 * do not change ratings, because their difficulty is unknown.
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
  const surprises: number[] = [];

  for (const attempt of attempts) {
    const card = cardsById.get(attempt.card);
    const taxon = taxaById.get(attempt.taxon);
    if (!card || !taxon) continue;
    const { type, format, timeLimitMs } = attempt.formatVersion === 1 ? firstFormat : attempt;
    const choices = attempt.choices.flatMap((id) => taxaById.get(id) ?? []);
    const photo = photoPoints(card, type);
    if (photo === null) continue;

    const updated = updateRatings(player, cards.get(card.id) ?? { rating: 0, answers: 0 }, {
      group: taxon.group,
      correct: attempt.correct,
      difficulty: photo + questionPoints({ taxon, type, format, choices, timeLimitMs }),
    });
    player = updated.player;
    cards.set(card.id, updated.card);
    surprises.push(updated.surprise);

    const review = updateReview(
      reviews.get(card.id),
      attempt.correct,
      Date.parse(attempt.answeredAt),
    );
    if (review) reviews.set(card.id, review);
    else reviews.delete(card.id);
    photos.push(card.photo);
  }

  const recent = surprises.slice(-formAnswers);
  return {
    player,
    cards,
    reviews,
    recentPhotos: new Set(photos.slice(-recentAnswers)),
    form: recent.reduce((sum, surprise) => sum + surprise, 0) / (recent.length + formCaution),
  };
}
