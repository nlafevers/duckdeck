import type { PhotoTags } from '../content/schema';
import { lookOf } from '../engine/first-guesses';
import type { DeckPhoto } from '../game/deck';

/* After a miss in Learning Mode, the bird that the player named is shown beside the right one (D-056). */

export interface ComparisonOptions {
  /** What the photo of the right bird shows. */
  like: PhotoTags;
  /** Photos that must not be shown, because the round still asks about them. */
  upcoming: ReadonlySet<string>;
  /** Photos that the player has seen before. */
  seen: { has: (photo: string) => boolean };
}

/**
 * The photo of a bird that compares best: a hen with a hen, and a bird in flight with a bird in
 * flight. Among equals, one that the player has seen comes first, because showing a new one means
 * that a later answer to it no longer says how hard it is (D-037).
 */
export function findComparison(
  photos: readonly DeckPhoto[],
  taxonId: string,
  { like, upcoming, seen }: ComparisonOptions,
): DeckPhoto | null {
  function rank({ photo: { id, tags } }: DeckPhoto): number {
    const matches = [
      lookOf(tags) === lookOf(like),
      tags.pose === like.pose,
      tags.distance === 'close',
      seen.has(id),
    ];
    // Each one counts for more than all that follow it.
    return matches.reduce((sum, isMatch) => sum * 2 + (isMatch ? 1 : 0), 0);
  }
  const [best] = photos
    .filter(({ photo }) => photo.taxon === taxonId && !upcoming.has(photo.id))
    .sort((a, b) => rank(b) - rank(a));
  return best ?? null;
}
