import type { LookAlikeGroup, PackManifest } from '../content/schema';
import { buildLearningDeck, type LearningDeck } from '../engine/learning-deck';
import { listKnownBirds, type KnownBird } from '../engine/learning-round';
import { replayAnswers, type Player, type StartingLevel } from '../engine/player';
import { modeOf, toAnswer, type Attempt, type Mode } from '../game/attempt';
import { measureGroups, type GroupProgress } from '../challenge/challenge-awards';
import { listCorrections, listEngineCards } from '../game/deck';
import { totalScore } from '../hunt/hunt-log';
import { recordSpecies, updateAwards, type Awards, type SpeciesRecords } from './journal';
import { totalPoints } from './rewards';

/** Everything the app shows or uses about the player, worked out from the answer log. */
export interface Stats {
  player: Player;
  /** Every mode keeps its own totals (D-041). */
  modes: Record<Mode, ModeStats>;
  awards: Awards;
  /** How close the player is to telling apart the birds of each look-alike group. */
  groups: GroupProgress[];
}

export interface ModeStats {
  records: SpeciesRecords;
  points: number;
}

interface Scored {
  score: number;
}

export interface MeasureOptions {
  savedAwards: Awards;
  /** How the player answered "How well do you know ducks?", or null when they did not. */
  level: StartingLevel | null;
  /** The groups that have a badge in ID Challenge Mode. */
  lookAlikeGroups?: readonly LookAlikeGroup[];
  /** Hunts and surveys have a score as a whole, so their points are not in the answers. */
  hunts?: readonly Scored[];
  surveys?: readonly Scored[];
}

export function measure(
  attempts: readonly Attempt[],
  manifests: readonly PackManifest[],
  { savedAwards, level, lookAlikeGroups = [], hunts = [], surveys = [] }: MeasureOptions,
): Stats {
  const measureMode = (mode: Mode): ModeStats => {
    const own = attempts.filter((attempt) => modeOf(attempt) === mode);
    return { records: recordSpecies(own, manifests), points: totalPoints(own) };
  };
  const learning = measureMode('learning');
  // Earned badges stay, even when the player later mixes the birds up again.
  const groups = measureGroups(attempts, lookAlikeGroups).map((progress) => ({
    ...progress,
    earned: progress.earned || savedAwards.lookAlikeGroups.includes(progress.group.id),
  }));
  const taxa = new Map(manifests.flatMap((manifest) => manifest.taxa).map((t) => [t.id, t]));
  const answers = attempts.map((attempt) => toAnswer(attempt, taxa));
  return {
    player: replayAnswers(answers, listEngineCards(manifests), {
      level: level ?? undefined,
      corrections: listCorrections(manifests),
    }),
    modes: {
      learning,
      'id-challenge': measureMode('id-challenge'),
      'hunt-challenge': { ...measureMode('hunt-challenge'), points: totalScore(hunts) },
      'survey-challenge': { ...measureMode('survey-challenge'), points: totalScore(surveys) },
    },
    awards: {
      ...updateAwards(savedAwards, learning.records, manifests),
      lookAlikeGroups: groups.filter(({ earned }) => earned).map(({ group }) => group.id),
    },
    groups,
  };
}

/** Every bird that the packs have photos of, to tell which ones the player knows. */
export function buildReferenceDeck(manifests: readonly PackManifest[]): LearningDeck {
  const taxa = new Map(manifests.flatMap((manifest) => manifest.taxa).map((t) => [t.id, t]));
  return buildLearningDeck(
    {
      taxa: [...taxa.values()].map((taxon) => ({ taxon, weight: 1 })),
      cards: [...listEngineCards(manifests).values()],
    },
    { corrections: listCorrections(manifests) },
  );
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
