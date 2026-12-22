import type { SpeciesGroup } from '../content/schema';

/*
 * Elo-style ratings (DESIGN.md §4, D-015, D-031). Players and questions share one scale: a player
 * answers a question right 80% of the time when its difficulty equals their rating (D-034).
 */

/** New players start with the easiest cards, which are rated 800. */
export const startingRating = 800;

/** Right answers for every wrong one when the difficulty equals the player's rating. */
const evenOdds = 0.8 / (1 - 0.8);

export interface Rating {
  rating: number;
  /** How many answers the rating is based on. */
  answers: number;
}

export interface PlayerRating {
  /** The average over the species groups that the player has met. */
  overall: Rating;
  /** How much better or worse the player is in a species group than overall. */
  groups: ReadonlyMap<SpeciesGroup, Rating>;
}

export const newPlayer: PlayerRating = {
  overall: { rating: startingRating, answers: 0 },
  groups: new Map(),
};

/** The player's rating for one species group. */
export function ratingIn({ overall, groups }: PlayerRating, group: SpeciesGroup): number {
  return overall.rating + (groups.get(group)?.rating ?? 0);
}

/** The expected chance that a player with this rating answers a question right. */
export function chanceOfSuccess(rating: number, difficulty: number): number {
  return evenOdds / (evenOdds + 10 ** ((difficulty - rating) / 400));
}

/** How far one answer can move a rating: from `first` down to `last` as answers accumulate. */
interface Step {
  first: number;
  last: number;
}

const overallStep: Step = { first: 64, last: 12 };
const groupStep: Step = { first: 24, last: 8 };
/** One player's answers say little about a card, so card ratings move slowly on one device. */
const cardStep: Step = { first: 16, last: 4 };

/** Steps are halfway from first to last after this many answers. */
const halfway = 20;

function move({ rating, answers }: Rating, step: Step, surprise: number): Rating {
  const size = step.last + (step.first - step.last) / (1 + answers / halfway);
  return { rating: rating + size * surprise, answers: answers + 1 };
}

export interface Outcome {
  group: SpeciesGroup;
  correct: boolean;
  /** The difficulty of the question, before the card's change from play. */
  difficulty: number;
}

/**
 * Moves the player's ratings toward the result of one answer. `card` is how much harder the card
 * has proved to be than its starting ratings say, and moves too. `surprise` is the result minus
 * the expected chance.
 */
export function updateRatings(
  player: PlayerRating,
  card: Rating,
  { group, correct, difficulty }: Outcome,
): { player: PlayerRating; card: Rating; surprise: number } {
  const expected = chanceOfSuccess(ratingIn(player, group), difficulty + card.rating);
  const surprise = (correct ? 1 : 0) - expected;
  const groupRating = player.groups.get(group) ?? { rating: 0, answers: 0 };
  const groups = new Map(player.groups).set(group, move(groupRating, groupStep, surprise));

  // Keep the group differences at zero on average. Otherwise they would rise along with a player
  // who does well everywhere, and the overall rating would stay too low.
  const average = [...groups.values()].reduce((sum, { rating }) => sum + rating, 0) / groups.size;
  for (const [id, entry] of groups) groups.set(id, { ...entry, rating: entry.rating - average });
  const overall = move(player.overall, overallStep, surprise);
  return {
    player: { overall: { ...overall, rating: overall.rating + average }, groups },
    card: move(card, cardStep, -surprise),
    surprise,
  };
}
