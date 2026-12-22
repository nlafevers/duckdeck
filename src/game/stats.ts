import type { PackManifest } from '../content/schema';
import { buildLearningDeck, type LearningDeck } from '../engine/learning-deck';
import { listKnownBirds, type KnownBird } from '../engine/learning-round';
import { replayAnswers, type Player, type StartingLevel } from '../engine/player';
import { modeOf, toAnswer, type Attempt, type Mode } from './attempt';
import { listEngineCards } from './deck';
import { recordSpecies, updateAwards, type Awards, type SpeciesRecords } from './journal';
import { totalPoints } from './rewards';

/** Everything the app shows or uses about the player, worked out from the answer log. */
export interface Stats {
  player: Player;
  /** Every mode keeps its own totals (D-041). */
  modes: Record<Mode, ModeStats>;
  /** From learning mode. */
  awards: Awards;
}

export interface ModeStats {
  records: SpeciesRecords;
  points: number;
}

export interface MeasureOptions {
  savedAwards: Awards;
  /** How the player answered "How well do you know ducks?", or null when they did not. */
  level: StartingLevel | null;
}

export function measure(
  attempts: readonly Attempt[],
  manifests: readonly PackManifest[],
  { savedAwards, level }: MeasureOptions,
): Stats {
  const measureMode = (mode: Mode): ModeStats => {
    const own = attempts.filter((attempt) => modeOf(attempt) === mode);
    return { records: recordSpecies(own, manifests), points: totalPoints(own) };
  };
  const learning = measureMode('learning');
  const taxa = new Map(manifests.flatMap((manifest) => manifest.taxa).map((t) => [t.id, t]));
  const answers = attempts.map((attempt) => toAnswer(attempt, taxa));
  return {
    player: replayAnswers(answers, listEngineCards(manifests), { level: level ?? undefined }),
    modes: { learning, 'id-challenge': measureMode('id-challenge') },
    awards: updateAwards(savedAwards, learning.records, manifests),
  };
}

/** Every bird that the packs have photos of, to tell which ones the player knows. */
export function buildReferenceDeck(manifests: readonly PackManifest[]): LearningDeck {
  const taxa = new Map(manifests.flatMap((manifest) => manifest.taxa).map((t) => [t.id, t]));
  return buildLearningDeck({
    taxa: [...taxa.values()].map((taxon) => ({ taxon, weight: 1 })),
    cards: [...listEngineCards(manifests).values()],
  });
}

/**
 * The birds to show as sharp or rusty. Right after a miss, the player has just seen the name and
 * would get it right, but does not know the bird yet, so it is not sharp.
 */
export function listBirdStates(
  deck: LearningDeck,
  { player, modes }: Pick<Stats, 'player' | 'modes'>,
  now: number,
): KnownBird[] {
  return listKnownBirds(deck, player, now).filter(
    ({ taxon, state }) =>
      state === 'rusty' || (modes.learning.records.get(taxon.id)?.streak ?? 0) > 0,
  );
}
