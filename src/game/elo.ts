import type { SpeciesGroup } from '../content/schema';

/*
 * Elo-style ratings (DESIGN.md §4, D-015, D-031). Players and cards share one scale: a player has
 * an even chance on a question whose difficulty equals their skill.
 */

/** Gives a new player about a 76% chance on the easiest cards, which are rated 800. */
export const startingSkill = 1000;

/** Added when a wrong answer looks like the right one. */
export const lookAlikeDifficulty = 75;

export interface Rating {
  rating: number;
  /** How many answers the rating is based on. */
  answers: number;
}

export interface PlayerRating {
  overall: Rating;
  /** How much better or worse the player is in a species group than overall. */
  groups: ReadonlyMap<SpeciesGroup, Rating>;
}

export const newPlayer: PlayerRating = {
  overall: { rating: startingSkill, answers: 0 },
  groups: new Map(),
};

/** The player's skill with one species group. */
export function skillIn({ overall, groups }: PlayerRating, group: SpeciesGroup): number {
  return overall.rating + (groups.get(group)?.rating ?? 0);
}

/** The expected chance that a player of this skill answers a question of this difficulty right. */
export function chanceOfSuccess(skill: number, difficulty: number): number {
  return 1 / (1 + 10 ** ((difficulty - skill) / 400));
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
  /** Added to the card's rating because of the answer format. */
  formatDifficulty: number;
}

/** Moves the player's and the card's ratings toward the result of one answer. */
export function updateRatings(
  player: PlayerRating,
  card: Rating,
  { group, correct, formatDifficulty }: Outcome,
): { player: PlayerRating; card: Rating } {
  const expected = chanceOfSuccess(skillIn(player, group), card.rating + formatDifficulty);
  const surprise = (correct ? 1 : 0) - expected;
  const groupRating = player.groups.get(group) ?? { rating: 0, answers: 0 };
  return {
    player: {
      overall: move(player.overall, overallStep, surprise),
      groups: new Map(player.groups).set(group, move(groupRating, groupStep, surprise)),
    },
    card: move(card, cardStep, -surprise),
  };
}
