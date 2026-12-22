/*
 * The rule that everything else rests on (DESIGN.md §4.1, D-036). Difficulty is measured in steps:
 * one step harder cuts the odds of knowing the answer in half.
 */

/** The chance that a player knows the answer. `gap` is the player minus the card, in steps. */
export function chanceOfKnowing(gap: number): number {
  return 1 / (1 + 2 ** -gap);
}

/** The chance of a right answer. A player who does not know still has the lucky guess. */
export function chanceOfRight(gap: number, luckyGuess: number): number {
  return luckyGuess + (1 - luckyGuess) * chanceOfKnowing(gap);
}

/** The gap at which a player gets this share of answers right. */
export function gapForChance(chance: number, luckyGuess: number): number {
  const knowing = (chance - luckyGuess) / (1 - luckyGuess);
  if (knowing <= 0 || knowing >= 1) throw new RangeError('No gap gives this chance');
  return Math.log2(knowing / (1 - knowing));
}

/** The chance of guessing right among this many choices, or 0 when the player types the answer. */
export function luckyGuess(choiceCount: number): number {
  return choiceCount > 0 ? 1 / choiceCount : 0;
}
