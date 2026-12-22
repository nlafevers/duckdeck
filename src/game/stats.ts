import type { PackManifest } from '../content/schema';
import type { Attempt } from './attempt';
import { recordSpecies, type SpeciesRecords } from './journal';
import { replayAttempts, type Progress } from './progress';
import { totalXp } from './rewards';

/** Everything the app shows or uses about the player, worked out from the answer log. */
export interface Stats {
  progress: Progress;
  records: SpeciesRecords;
  xp: number;
}

export function measure(attempts: readonly Attempt[], manifests: readonly PackManifest[]): Stats {
  return {
    progress: replayAttempts(attempts, manifests),
    records: recordSpecies(attempts, manifests),
    xp: totalXp(attempts),
  };
}
