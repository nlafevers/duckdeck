const day = 24 * 60 * 60 * 1000;

/** Breaks before a missed card comes back: the next round, then after a day, then a week. */
const breaks: readonly number[] = [0, day, 7 * day];

/** A card the player missed and has not yet learned. */
export interface Review {
  /** How many times in a row the player got the card right when it was due. */
  step: number;
  /** When the card should come back, in milliseconds since 1970. */
  due: number;
}

/**
 * The card's review after an answer, or undefined when it needs none. A miss starts over. A right
 * answer before the card is due changes nothing, so that repeats on one day count once.
 */
export function updateReview(
  review: Review | undefined,
  correct: boolean,
  answeredAt: number,
): Review | undefined {
  if (!correct) return { step: 0, due: answeredAt };
  if (!review || answeredAt < review.due) return review;
  const step = review.step + 1;
  const wait = breaks[step];
  return wait === undefined ? undefined : { step, due: answeredAt + wait };
}
