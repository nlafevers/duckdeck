import type { SpecialKind, SpecialStreak } from '../challenge/challenge-awards';

const kindNames: Record<SpecialKind, string> = {
  hen: 'hens',
  eclipse: 'drakes in eclipse',
  young: 'young birds',
};

/** Special streaks in a sentence, such as "hens (12 cards), young birds (10 cards)". */
export function describeStreaks(streaks: readonly SpecialStreak[]): string {
  return streaks.map(({ kind, cards }) => `${kindNames[kind]} (${String(cards)} cards)`).join(', ');
}
