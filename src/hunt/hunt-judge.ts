import type { NoBag, Taxon } from '../content/schema';
import { sexesLookAlike } from '../content/traits';
import type { TableBag, TableRule } from '../bag-limits/bag-limits';

/*
 * Whether a bird is legal to shoot (DESIGN.md §2.4), given the table of bag limits that the player
 * confirmed (D-043) and the birds already in the bag.
 */

/** What decides whether a bird is legal, besides the birds already taken. */
export interface HuntRules {
  bags: readonly TableBag[];
  /** Birds without a season in this place, with the reasons. */
  closed: readonly Pick<NoBag, 'taxa' | 'reason'>[];
}

/** A bird in the sights, or in the bag. */
export interface HuntedBird {
  /** The ID of the species. */
  taxon: string;
  isHen: boolean;
}

/** Why a bird is not legal. */
export type Violation =
  /** It has no season, and `reason` says why. Null when the table does not mention the bird. */
  | { kind: 'closed'; reason: string | null }
  /** The player left the limit of its bag empty, so these birds may not be hunted. */
  | { kind: 'no-limit'; bag: string }
  /** The bag, or the limit within it that `rule` names, has no room for another one. */
  | { kind: 'full'; bag: string; rule: string | null; limit: number };

function covers(rule: TableRule, { taxon, isHen }: HuntedBird): boolean {
  return rule.taxa.includes(taxon) && (isHen || !rule.hensOnly);
}

/** Null when the bird is legal. */
export function findViolation(
  { bags, closed }: HuntRules,
  taken: readonly HuntedBird[],
  bird: HuntedBird,
): Violation | null {
  const reason = closed.find(({ taxa }) => taxa.includes(bird.taxon))?.reason;
  if (reason !== undefined) return { kind: 'closed', reason };
  const bag = bags.find(({ taxa }) => taxa.includes(bird.taxon));
  if (!bag) return { kind: 'closed', reason: null };
  if (bag.limit === null) return { kind: 'no-limit', bag: bag.name };

  // A limit for this very bird explains more than the limit of the whole bag.
  for (const rule of bag.rules) {
    if (rule.limit === null || !covers(rule, bird)) continue;
    const counted = taken.filter(
      (other) => covers(rule, other) && (!rule.eachSpecies || other.taxon === bird.taxon),
    );
    if (counted.length >= rule.limit) {
      return { kind: 'full', bag: bag.name, rule: rule.label, limit: rule.limit };
    }
  }
  const inBag = taken.filter(({ taxon }) => bag.taxa.includes(taxon));
  return inBag.length >= bag.limit
    ? { kind: 'full', bag: bag.name, rule: null, limit: bag.limit }
    : null;
}

/** Whether only hens of this species count toward some limit, so that the sex has to be known. */
export function hasHenLimit({ bags }: Pick<HuntRules, 'bags'>, taxon: string): boolean {
  return bags.some(({ rules }) =>
    rules.some(({ taxa, hensOnly, limit }) => hensOnly && limit !== null && taxa.includes(taxon)),
  );
}

/** The kinds of birds that limits can tell apart, with the least restricted ones first. */
function listKinds({ bags }: HuntRules, taxa: readonly Taxon[]): HuntedBird[] {
  const rules = bags.flatMap((bag) => bag.rules).filter(({ limit }) => limit !== null);
  const countRules = (bird: HuntedBird) => rules.filter((rule) => covers(rule, bird)).length;
  return taxa
    .flatMap((taxon): HuntedBird[] => [
      { taxon: taxon.id, isHen: false },
      ...(sexesLookAlike(taxon) ? [] : [{ taxon: taxon.id, isHen: true }]),
    ])
    .sort((a, b) => countRules(a) - countRules(b));
}

/** Whether the limits leave no room for any of these birds. */
export function isBagFull(
  rules: HuntRules,
  taken: readonly HuntedBird[],
  taxa: readonly Taxon[],
): boolean {
  return listKinds(rules, taxa).every((bird) => findViolation(rules, taken, bird) !== null);
}

/**
 * How many of these birds a hunter may take in a day. It can be fewer than the total of a bag, such
 * as when the bag allows 6 ducks, but the only ducks around are two species with a limit of 2.
 */
export function countLimit(rules: HuntRules, taxa: readonly Taxon[]): number {
  const taken: HuntedBird[] = [];
  for (const bird of listKinds(rules, taxa)) {
    while (findViolation(rules, taken, bird) === null) taken.push(bird);
  }
  return taken.length;
}
