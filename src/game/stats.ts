import type { PackManifest } from '../content/schema';
import type { Attempt } from './attempt';
import { recordSpecies, updateAwards, type Awards, type SpeciesRecords } from './journal';
import { replayAttempts, type Progress } from './progress';
import { totalXp } from './rewards';

/** Everything the app shows or uses about the player, worked out from the answer log. */
export interface Stats {
  progress: Progress;
  records: SpeciesRecords;
  awards: Awards;
  xp: number;
}

export function measure(
  attempts: readonly Attempt[],
  manifests: readonly PackManifest[],
  savedAwards: Awards,
): Stats {
  const records = recordSpecies(attempts, manifests);
  return {
    progress: replayAttempts(attempts, manifests),
    records,
    awards: updateAwards(savedAwards, records, manifests),
    xp: totalXp(attempts),
  };
}
