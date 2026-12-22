import type { Card } from '../content/schema';
import type { Deck, DeckPhoto, DeckTaxon } from './deck';
import {
  answerRules,
  photoPoints,
  questionPoints,
  questionTypes,
  type AnswerRules,
  type QuestionType,
} from './difficulty';
import { ratingIn } from './elo';
import type { Progress } from './progress';
import { createQuestion, drawChoices, type Question } from './question';
import { pickWeighted, shuffle, type Random } from './random';
import { drawOffsets } from './spread';

/** One in this many cards may be a review, and as many may show the same species. */
const cardsPerReview = 5;

/** When fewer photos than this are close enough to a target, the next closest ones join in. */
const minimumPool = 5;

/** Questions this close to a target are as good as each other. */
const tolerance = 25;

/** Questions that join in for variety are at most this much further off than the closest one. */
const maxExtraDistance = 50;

export interface SelectionOptions {
  count: number;
  /** The current time, in milliseconds since 1970. */
  now: number;
  random: Random;
}

/** One way to ask about one card. */
interface Candidate {
  card: Card;
  source: DeckPhoto;
  entry: DeckTaxon;
  type: QuestionType;
  rules: AnswerRules;
  difficulty: number;
  /** How much harder the question is than the player's rating for the species group. */
  offset: number;
}

/**
 * Builds a round for this player, each question with a different photo. The difficulties spread
 * around the player's rating, and their average matches it as closely as the deck allows.
 */
export function selectQuestions(
  deck: Deck,
  progress: Progress,
  { count, now, random }: SelectionOptions,
): Question[] {
  const candidates = listCandidates(deck, progress, random);
  // Start at the end that the deck may not reach. What it lacks there is then made up for by the
  // other questions, so that beginners do not get hard ones to go with cards that are easy enough.
  const isDeckHarder = candidates.filter(({ offset }) => offset > 0).length > candidates.length / 2;
  const targets = drawOffsets(count, progress.form, random).sort((a, b) =>
    isDeckHarder ? a - b : b - a,
  );
  const round: Candidate[] = [];
  /** How much harder the questions so far should have been, in total. */
  let shortfall = 0;
  const maxReviews = Math.ceil(count / cardsPerReview);
  /** A species appears no more often than this, unless the deck is too small. */
  const maxCardsPerTaxon = Math.max(2, Math.ceil(count / cardsPerReview));

  function isUnused({ source }: Candidate): boolean {
    return round.every((chosen) => chosen.source !== source);
  }
  function isUnderLimit({ entry }: Candidate): boolean {
    return round.filter((chosen) => chosen.entry === entry).length < maxCardsPerTaxon;
  }
  function isNotRecent({ source }: Candidate): boolean {
    return !progress.recentPhotos.has(source.photo.id);
  }

  /** Adds the best fit for the next target, corrected for how far off the round is so far. */
  function add(open: readonly Candidate[]) {
    const target = targets[round.length] ?? 0;
    const correction = shortfall / (count - round.length);
    const chosen = pickFrom(nearest(open, target + correction), random);
    if (!chosen) throw new Error('The deck ran out of photos');
    shortfall += target - chosen.offset;
    round.push(chosen);
  }

  // Newly missed cards come first, and then those that have waited longest.
  const cards = new Map(
    shuffle(candidates, random).map((candidate) => [candidate.card, candidate]),
  );
  const due = [...cards]
    .flatMap(([card, candidate]) => {
      const review = progress.reviews.get(card.id);
      return review && review.due <= now ? [{ card, candidate, review }] : [];
    })
    .sort((a, b) => a.review.step - b.review.step || a.review.due - b.review.due);
  for (const { card, candidate } of due) {
    if (round.length === maxReviews) break;
    if (isUnused(candidate) && isUnderLimit(candidate)) {
      add(candidates.filter((other) => other.card === card));
    }
  }

  while (round.length < count) {
    const unused = candidates.filter(isUnused);
    // Give up the preferences one by one when the deck is too small to meet them.
    const underLimit = unused.filter(isUnderLimit);
    const notRecent = underLimit.filter(isNotRecent);
    add([notRecent, underLimit, unused].find((open) => open.length > 0) ?? []);
  }

  return shuffle(round, random).map(({ card, source, entry, type, rules, difficulty }) =>
    createQuestion(card, { source, taxon: entry.taxon }, type, rules, difficulty, deck, random),
  );
}

/** Every card with every question and answer type that suits it. */
function listCandidates(deck: Deck, { player, cards }: Progress, random: Random): Candidate[] {
  const taxa = new Map(
    deck.taxa.map((entry) => {
      const { taxon } = entry;
      // The points depend on which species are in the deck, but not on which of them are drawn.
      const ways = (Object.keys(questionTypes) as QuestionType[]).flatMap((type) =>
        answerRules.map((rules) => {
          const choices = drawChoices(taxon, rules, deck, random);
          return { type, rules, points: questionPoints({ taxon, choices, ...rules, type }) };
        }),
      );
      return [taxon.id, { entry, ways, rating: ratingIn(player, taxon.group) }];
    }),
  );

  return deck.photos.flatMap((source) => {
    const known = taxa.get(source.photo.taxon);
    if (!known) return [];
    const { entry, ways, rating } = known;
    return source.cards.flatMap((card) => {
      const change = cards.get(card.id)?.rating ?? 0;
      return ways.flatMap(({ type, rules, points }) => {
        const photo = photoPoints(card, type);
        if (photo === null) return [];
        const difficulty = photo + change + points;
        return [{ card, source, entry, type, rules, difficulty, offset: difficulty - rating }];
      });
    });
  });
}

/** The questions close to the target, or the closest ones when they have too few photos. */
function nearest(open: readonly Candidate[], target: number): Candidate[] {
  const distances = open
    .map((candidate) => ({
      candidate,
      distance: Math.max(0, Math.abs(candidate.offset - target) - tolerance),
    }))
    .sort((a, b) => a.distance - b.distance);
  const photos = new Set<DeckPhoto>();
  const closest = distances[0]?.distance ?? 0;
  let limit = closest;
  for (const { candidate, distance } of distances) {
    if (photos.size >= minimumPool || distance > closest + maxExtraDistance) break;
    photos.add(candidate.source);
    limit = distance;
  }
  return distances.filter(({ distance }) => distance <= limit).map(({ candidate }) => candidate);
}

/** Picks a species by its weight, then one of its cards, and then a way to ask about it. */
function pickFrom(open: readonly Candidate[], random: Random): Candidate | undefined {
  const entry = pickWeighted([...new Set(open.map((candidate) => candidate.entry))], random);
  const ofSpecies = open.filter((candidate) => candidate.entry === entry);
  const [card] = shuffle([...new Set(ofSpecies.map((candidate) => candidate.card))], random);
  return shuffle(
    ofSpecies.filter((candidate) => candidate.card === card),
    random,
  )[0];
}
