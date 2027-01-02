import { readTraits } from '../content/traits';
import type { TableBag } from '../bag-limits/bag-limits';
import type { HuntedCard } from './hunt';
import type { Violation } from './hunt-judge';
import type { Response } from '../game/question';
import { describeBird } from '../game/trait-texts';

/** Why a bird is not legal, as a sentence. */
export function describeViolation(violation: Violation): string {
  switch (violation.kind) {
    case 'closed':
      return violation.reason ?? 'Your bag limits have no season for it.';
    case 'no-limit':
      return `You left the limit empty in your bag limits (${violation.bag}), so you may not hunt it.`;
    case 'full': {
      const name = violation.rule ?? violation.bag;
      return violation.limit === 0
        ? `Your limit is 0 (${name}).`
        : `You already had your limit of ${String(violation.limit)} (${name}).`;
    }
  }
}

/** The limits of a bag, such as "6 a day. Hen Mallards: 2." */
export function describeLimits({ limit, rules }: TableBag): string {
  const parts = rules.flatMap((rule) =>
    rule.limit === null ? [] : [`${rule.label}: ${String(rule.limit)}`],
  );
  return [`${String(limit ?? 0)} a day`, ...parts].join('. ') + '.';
}

/** Names the bird with its sex, when the photo shows it, such as "Mallard (hen)". */
export function describeHunted({
  question: { taxon, card },
}: Pick<HuntedCard, 'question'>): string {
  const { sex } = readTraits(card.tags, taxon);
  return describeBird(taxon.commonName, sex ? { sex } : {}, taxon);
}

/** The name of a bird with "a" or "an" before it. */
export function withArticle(name: string): string {
  return `${/^(?!Eu)[AEIOU]/.test(name) ? 'an' : 'a'} ${name}`;
}

/** What the player said about a bird that they named wrong, such as "You called it a Gadwall". */
export function describeWrongName({ species }: Response): string {
  return species ? `You called it ${withArticle(species.commonName)}` : 'You did not know its name';
}

/** The birds in the bag, such as "Gadwall (drake) × 2, Mallard (hen)". */
export function describeBag(bag: readonly HuntedCard[]): string {
  const counts = new Map<string, number>();
  for (const name of bag.map(describeHunted)) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => (count > 1 ? `${name} × ${String(count)}` : name))
    .join(', ');
}

/** What the streak of this mode counts. */
export const huntStreakName = 'Hunts in a row without a bad shot';
