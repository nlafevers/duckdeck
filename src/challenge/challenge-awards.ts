import type { LookAlikeGroup, PackManifest, PhotoTags } from '../content/schema';
import { readTraits, type TraitTaxon } from '../content/traits';
import { modeOf, namedSpecies, type Attempt } from '../game/attempt';
import { listStreakAnswers } from '../progress/rewards';

/*
 * What players earn in ID Challenge Mode (DESIGN.md §2.6, D-057): a badge for telling the birds of
 * a look-alike group apart, and special streaks for the plumages that are hard to name. Both need
 * the species right on 9 of the last 10 cards.
 */

export const cardsThatCount = 10;
export const rightCardsNeeded = 9;

function isEnough(last: readonly boolean[]): boolean {
  return last.length === cardsThatCount && last.filter(Boolean).length >= rightCardsNeeded;
}

export interface GroupProgress {
  group: LookAlikeGroup;
  /** How many of the last cards of each bird were right, in the order of the group. */
  birds: { taxon: string; right: number; isKnown: boolean }[];
  /** Whether all birds were known at the same time, now or earlier. */
  earned: boolean;
}

/** How close the player is to the badge of each look-alike group. Answers are oldest first. */
export function measureGroups(
  attempts: readonly Attempt[],
  groups: readonly LookAlikeGroup[],
): GroupProgress[] {
  const answers = attempts.filter((attempt) => modeOf(attempt) === 'id-challenge');
  return groups.map((group) => {
    const lastCards = new Map(group.taxa.map((id) => [id, [] as boolean[]]));
    let earned = false;
    for (const answer of answers) {
      const last = lastCards.get(answer.taxon);
      if (!last) continue;
      lastCards.set(answer.taxon, [...last, namedSpecies(answer)].slice(-cardsThatCount));
      earned ||= [...lastCards.values()].every(isEnough);
    }
    const birds = [...lastCards].map(([taxon, last]) => ({
      taxon,
      right: last.filter(Boolean).length,
      isKnown: isEnough(last),
    }));
    return { group, birds, earned };
  });
}

export const specialKinds = ['hen', 'eclipse', 'young'] as const;
export type SpecialKind = (typeof specialKinds)[number];

function kindOf(tags: PhotoTags, taxon: TraitTaxon): SpecialKind | null {
  const { sex, age, eclipse } = readTraits(tags, taxon);
  if (age === 'young') return 'young';
  if (eclipse === 'yes') return 'eclipse';
  return sex === 'hen' ? 'hen' : null;
}

export interface SpecialStreak {
  kind: SpecialKind;
  /** How many cards of this kind the streak has lasted, with the misses that it allows. */
  cards: number;
}

/**
 * The special streaks that are going on. One starts after 10 cards of its kind with at most one
 * miss, and ends when fewer than 9 of the last 10 are right, or when the day streak ends. A new one
 * then starts from nothing.
 */
export function listSpecialStreaks(
  attempts: readonly Attempt[],
  manifests: readonly PackManifest[],
  now: Date,
): SpecialStreak[] {
  const taxa = new Map(manifests.flatMap((manifest) => manifest.taxa).map((t) => [t.id, t]));
  const photos = new Map(manifests.flatMap((manifest) => manifest.photos).map((p) => [p.id, p]));
  const streaks = new Map<SpecialKind, { last: boolean[]; cards: number }>();

  for (const answer of listStreakAnswers(attempts, now)) {
    if (answer.formatVersion < 4 || answer.mode !== 'id-challenge') continue;
    const taxon = taxa.get(answer.taxon);
    const photo = photos.get(answer.photo);
    const kind = taxon && photo && kindOf(photo.tags, taxon);
    if (!kind) continue;
    const { last, cards } = streaks.get(kind) ?? { last: [], cards: 0 };
    const updated = [...last, namedSpecies(answer)].slice(-cardsThatCount);
    if (isEnough(updated)) {
      streaks.set(kind, { last: updated, cards: cards > 0 ? cards + 1 : cardsThatCount });
    } else {
      streaks.set(kind, { last: cards > 0 ? [] : updated, cards: 0 });
    }
  }
  return specialKinds.flatMap((kind) => {
    const cards = streaks.get(kind)?.cards ?? 0;
    return cards > 0 ? [{ kind, cards }] : [];
  });
}
