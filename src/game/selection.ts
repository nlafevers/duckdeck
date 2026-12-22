import type { Deck, DeckPhoto, DeckTaxon } from './deck';
import { chanceOfSuccess, skillIn } from './elo';
import { answerTypes, levels, photoLevel, type Level } from './level';
import type { Progress } from './progress';
import { createQuestion, formatDifficulty, type Question } from './question';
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

/** One in this many cards may be a review, and as many may show the same species. */
const cardsPerReview = 5;

/** One in this many cards is an easier one, and one a harder one. */
const cardsPerExtra = 10;

/** When fewer photos than this fit a band, the ones closest to it join in, for variety. */
const minimumPool = 5;

export interface SelectionOptions {
  count: number;
  level: Level;
  /** The current time, in milliseconds since 1970. */
  now: number;
  random: Random;
}

interface Candidate {
  question: Question;
  source: DeckPhoto;
  entry: DeckTaxon;
  /** How much the player's level favors this photo and way of answering. */
  weight: number;
  /** The player's expected chance of a right answer. */
  chance: number;
}

/** Chooses the questions of a round for this player, each with a different photo. */
export function selectQuestions(
  deck: Deck,
  progress: Progress,
  { count, level, now, random }: SelectionOptions,
): Question[] {
  const candidates = shuffle(listCandidates(deck, progress, count, level, random), random);
  const round: Candidate[] = [];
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

  // Newly missed cards come first, and then those that have waited longest.
  const due = candidates
    .flatMap((candidate) => {
      const review = progress.reviews.get(candidate.question.card.id);
      return review && review.due <= now ? [{ candidate, review }] : [];
    })
    .sort((a, b) => a.review.step - b.review.step || a.review.due - b.review.due);
  for (const { candidate } of due) {
    if (round.length === maxReviews) break;
    if (!isUnused(candidate) || !isUnderLimit(candidate)) continue;
    const { card } = candidate.question;
    const ways = candidates.filter(({ question }) => question.card === card);
    round.push(pickFrom(nearest(ways, targetBand), random) ?? candidate);
  }

  for (let extra = 0; extra < Math.floor(count / cardsPerExtra); extra++) {
    add(confidenceBand);
    add(stretchBand);
  }
  while (round.length < count) add(targetBand);

  function add(band: Band) {
    const unused = candidates.filter(isUnused);
    // Give up the preferences one by one when the deck is too small to meet them.
    const underLimit = unused.filter(isUnderLimit);
    const notRecent = underLimit.filter(isNotRecent);
    const open = [notRecent, underLimit, unused].find((cards) => cards.length > 0);
    const chosen = open && pickFrom(nearest(open, band), random);
    if (!chosen) throw new Error('The deck ran out of photos');
    round.push(chosen);
  }

  return shuffle(round, random).map(({ question }) => question);
}

/**
 * Every card that the level may show, once for each way of answering that the level has. When the
 * level has too few photos for the round, cards from the next levels join in.
 */
function listCandidates(
  deck: Deck,
  { player, cards }: Progress,
  count: number,
  level: Level,
  random: Random,
): Candidate[] {
  const highest =
    levels.find(
      (rules) =>
        rules.level >= level &&
        deck.photos.filter(({ photo }) => photoLevel(photo.tags) <= rules.level).length >= count,
    )?.level ?? level;
  const ways = answerTypes.filter((way) => way.level <= level);
  const taxa = new Map(deck.taxa.map((entry) => [entry.taxon.id, entry]));

  return deck.photos.flatMap((source) => {
    const entry = taxa.get(source.photo.taxon);
    const firstLevel = photoLevel(source.photo.tags);
    if (!entry || firstLevel > highest) return [];
    const skill = skillIn(player, entry.taxon.group);
    return source.cards.flatMap((card) => {
      const rating = cards.get(card.id)?.rating ?? card.rating;
      return ways.map((way) => {
        const question = createQuestion(card, source, entry.taxon, level, way, deck, random);
        return {
          question,
          source,
          entry,
          weight: firstLevel * way.level,
          chance: chanceOfSuccess(skill, rating + formatDifficulty(question)),
        };
      });
    });
  });
}

/** The questions inside the band, or the closest ones when it has too few photos. */
function nearest(cards: readonly Candidate[], { from, to }: Band): Candidate[] {
  const distances = cards
    .map((card) => ({ card, distance: Math.max(from - card.chance, card.chance - to, 0) }))
    .sort((a, b) => a.distance - b.distance);
  const photos = new Set<DeckPhoto>();
  let limit = 0;
  for (const { card, distance } of distances) {
    if (photos.size >= minimumPool) break;
    photos.add(card.source);
    limit = distance;
  }
  return distances.filter(({ distance }) => distance <= limit).map(({ card }) => card);
}

/** Picks a species by its weight, and then one of its questions, favoring higher levels. */
function pickFrom(cards: readonly Candidate[], random: Random): Candidate | undefined {
  const entry = pickWeighted([...new Set(cards.map((card) => card.entry))], random);
  return pickWeighted(
    cards.filter((card) => card.entry === entry),
    random,
  );
}
