/*
 * What hunts and surveys have in common about badges and streaks (DESIGN.md §2.5, D-116). They are
 * worked out from the saved hunts and surveys, and earned badges are kept with the player's awards.
 */

export interface ModeBadge {
  /** Unlike the badges for species groups, it starts with the name of the mode. */
  id: string;
  name: string;
  earned: boolean;
  /** How close the player has come so far, from 0 to 1. */
  best: number;
}

export interface ModeStreak {
  current: number;
  longest: number;
}

export interface ModeAwards {
  badges: ModeBadge[];
  streak: ModeStreak;
}

/** What one hunt or survey means for a streak. Null neither extends it nor ends it. */
export type StreakResult = 'extends' | 'ends' | null;

/** The results are oldest first. */
export function measureStreak(results: readonly StreakResult[]): ModeStreak {
  let current = 0;
  let longest = 0;
  for (const result of results) {
    if (result === 'ends') current = 0;
    if (result === 'extends') current += 1;
    longest = Math.max(longest, current);
  }
  return { current, longest };
}

/** The badge that these results are worth. A result of 1 earns it, and an earned one stays. */
export function measureBadge(
  { id, name }: Pick<ModeBadge, 'id' | 'name'>,
  results: readonly number[],
  earlier: readonly string[],
): ModeBadge {
  const best = Math.max(0, ...results);
  return { id, name, earned: best >= 1 || earlier.includes(id), best };
}

/** Records from other devices come in later, so they are not always in order. */
export function sortByStart<T extends { startedAt: string }>(records: readonly T[]): T[] {
  return [...records].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
}
