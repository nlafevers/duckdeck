import { rateQuestion, type Limits } from '../engine/difficulty';
import { typicalChanceAt } from '../engine/points';

/*
 * The score of a hunt (DESIGN.md §2.4, D-042): V · [(h/B) · (h/n) − c·w]. A bird that the player
 * named wrong does not count toward the share of the bag that is filled (h/B).
 */

/** What happened in a hunt, in numbers. */
export interface HuntTally {
  /** How many birds the hunter could have taken: n. */
  legal: number;
  /** How many of them are in the bag: h. */
  taken: number;
  /** How many birds in the bag were named wrong after the shot. */
  misnamed: number;
  /** Shots at birds that were not legal, or that were named wrong when that counts as one: w. */
  badShots: number;
}

export interface HuntStakes {
  /** How many birds make a full bag: B. */
  limit: number;
  /** The points for a perfect hunt: V. */
  value: number;
  /** How many perfect hunts a bad shot costs: c. */
  badShotCost: number;
}

/** The share of the points for a perfect hunt that the birds in the bag earn, from 0 to 1. */
export function shareEarned(
  { legal, taken, misnamed }: HuntTally,
  { limit }: Pick<HuntStakes, 'limit'>,
): number {
  if (legal === 0 || limit === 0) return 0;
  return ((taken - misnamed) / limit) * (taken / legal);
}

/** In tenths. Bad shots can take it far below zero. */
export function scoreHunt(tally: HuntTally, stakes: HuntStakes): number {
  const { value, badShotCost } = stakes;
  const share = shareEarned(tally, stakes) - badShotCost * tally.badShots;
  // Adding zero turns a negative zero into a plain one.
  return Math.round(value * share * 10) / 10 + 0;
}

/** How the player names a bird after the shot. */
export const huntNamings = ['none', 'choices', 'typed'] as const;
export type HuntNaming = (typeof huntNamings)[number];

/** What makes a hunt harder. */
export interface HuntDifficulty {
  limits: Limits;
  /** Whether the player sees what is in the bag. */
  showBag: boolean;
  naming: HuntNaming;
  /** Whether a wrong name counts as a bad shot. Only matters when the player names the birds. */
  strictNaming: boolean;
  /** Whether a bad shot ends the hunt. */
  strict: boolean;
}

/** Steps for keeping count in one's head, and for having no room for a mistake. */
const extraStep = 0.5;
/** Fire or hold. */
const decisionChoices = 2;
/** How many names there are to choose from after a shot. */
export const nameChoices = 4;

/**
 * The points for each bird of a full bag. Like the points in the other modes, they follow from how
 * often the typical player gets the average bird right (D-040). Firing or holding takes telling a
 * bird from its look-alikes. Naming the bird is a second question.
 */
export function pointsPerBird({
  limits,
  showBag,
  naming,
  strictNaming,
  strict,
}: HuntDifficulty): number {
  const extra = (showBag ? 0 : extraStep) + (strict ? extraStep : 0);
  const decision = rateQuestion({ subject: 'species', way: 'look-alikes', limits }).value + extra;
  let worth = 1 / typicalChanceAt(decision, decisionChoices);
  if (naming !== 'none') {
    const way = naming === 'typed' ? 'typed' : 'look-alikes';
    // Only the decision has a time limit, but the photo may be gone.
    const asked = { subject: 'species', way, limits: { ...limits, answerMs: null } } as const;
    const difficulty = rateQuestion(asked).value + (strictNaming ? extraStep : 0);
    worth += 1 / typicalChanceAt(difficulty, naming === 'typed' ? 0 : nameChoices);
  }
  return worth;
}

/**
 * The points for a perfect hunt: V. It grows with the limit, so that a bird in the bag is worth the
 * same in a long hunt as in a short one.
 */
export function perfectHunt(limit: number, difficulty: HuntDifficulty): number {
  return Math.round(limit * pointsPerBird(difficulty) * 10) / 10;
}
