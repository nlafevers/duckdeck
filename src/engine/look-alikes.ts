import type { LookAlikeChanges, Taxon } from '../content/schema';
import { isAbout } from './answer';
import { fewestPlayersForPart } from './many-players';
import type { CountedPart } from './shared-answers';

/*
 * Works out which birds players really take for each other (DESIGN.md §4.6). Every pair of birds has
 * a weight, and a player who misses a bird picks one of the wrong answers in proportion to their
 * weights. This is Luce's choice model, so it does not matter which birds were offered together.
 *
 * Weights start from the hand-made lists of look-alikes, and answers move them. A list changes only
 * when the answers leave little doubt, because a rare pair can look mixed up by chance.
 */

type Bird = Pick<Taxon, 'id' | 'group' | 'lookAlikes'>;

/** Before there are answers. A look-alike is the yardstick. */
const firstWeights = { lookAlike: 1, sameGroup: 0.3, other: 0.05 };
/** Birds with at least this weight count as look-alikes. */
const enough = 0.6;
/** How many average misses the first weights are worth. */
const firstWeightStrength = 5;

/** How many standard deviations a weight has to be on the other side of `enough`. */
const certainty = 1.5;

const maxRounds = 200;
const settled = 0.001;

/** Two taxon IDs in alphabetical order. */
type Pair = readonly [string, string];

function keyOf(a: string, b: string): string {
  return a < b ? `${a} ${b}` : `${b} ${a}`;
}

interface Miss {
  player: string;
  picked: string;
  /** The pairs of the bird in the photo with each wrong answer that the player could give. */
  offered: string[];
}

function listMisses(answers: readonly CountedPart[], birds: readonly Bird[]): Miss[] {
  const known = new Set(birds.map(({ id }) => id));
  // Who types a name thinks of the birds they practice, which are not those of all packs.
  const practiced = new Map<string, Set<string>>();
  for (const { player, card } of answers) {
    practiced.set(player, (practiced.get(player) ?? new Set()).add(card.taxon.id));
  }
  return answers.filter(isAbout('species')).flatMap(({ player, card, choices, given, right }) => {
    if (right || given === null) return [];
    const shown = card.taxon.id;
    const possible = choices.length > 0 ? choices : [...(practiced.get(player) ?? [])];
    const offered = possible.filter((id) => id !== shown && known.has(id));
    if (!offered.includes(given)) return [];
    return [
      { player, picked: keyOf(shown, given), offered: offered.map((id) => keyOf(shown, id)) },
    ];
  });
}

export interface PairWeight {
  value: number;
  /** The standard deviation. */
  error: number;
}

/** The error of a weight: the standard deviation of a gamma distribution. */
function errorOf(first: number, picks: number, expected: number): number {
  return Math.sqrt(first * firstWeightStrength + picks) / (firstWeightStrength + expected);
}

/** Works out the weights of all pairs, by the two IDs with a space between them. */
export function weighPairs(
  answers: readonly CountedPart[],
  birds: readonly Bird[],
): Map<string, PairWeight> {
  const first = new Map<string, number>();
  birds.forEach((bird, index) => {
    for (const other of birds.slice(index + 1)) {
      const others = bird.group === other.group ? 'sameGroup' : 'other';
      const kind = bird.lookAlikes.includes(other.id) ? 'lookAlike' : others;
      first.set(keyOf(bird.id, other.id), firstWeights[kind]);
    }
  });
  const picks = new Map<string, number>();
  // Players who typed could give the same wrong answers, so there are far fewer sets than misses.
  const sets = new Map<string, { offered: string[]; times: number }>();
  for (const { picked, offered } of listMisses(answers, birds)) {
    picks.set(picked, (picks.get(picked) ?? 0) + 1);
    const set = sets.get(offered.join()) ?? { offered, times: 0 };
    sets.set(offered.join(), { offered, times: set.times + 1 });
  }

  // Each round compares how often a pair was mixed up with how often its weight would predict it.
  const weights = new Map(first);
  const errors = new Map([...first].map(([pair, weight]) => [pair, errorOf(weight, 0, 0)]));
  for (let round = 0; round < maxRounds; round++) {
    const exposure = new Map<string, number>();
    for (const { offered, times } of sets.values()) {
      const total = offered.reduce((sum, pair) => sum + (weights.get(pair) ?? 0), 0);
      for (const pair of offered) exposure.set(pair, (exposure.get(pair) ?? 0) + times / total);
    }
    let change = 0;
    for (const [pair, expected] of exposure) {
      const start = (first.get(pair) ?? 0) * firstWeightStrength;
      const weight = (start + (picks.get(pair) ?? 0)) / (firstWeightStrength + expected);
      change = Math.max(change, Math.abs(weight - (weights.get(pair) ?? 0)));
      weights.set(pair, weight);
      errors.set(pair, errorOf(first.get(pair) ?? 0, picks.get(pair) ?? 0, expected));
    }
    if (change < settled) break;
  }
  return new Map(
    [...weights].map(([pair, value]) => [pair, { value, error: errors.get(pair) ?? 0 }]),
  );
}

/** Pairs that players mix up without being listed, and listed ones that they tell apart. */
export function findLookAlikeChanges(
  answers: readonly CountedPart[],
  birds: readonly Bird[],
): LookAlikeChanges {
  const pickedBy = new Map<string, Set<string>>();
  const offeredTo = new Map<string, Set<string>>();
  const add = (players: Map<string, Set<string>>, pair: string, player: string) =>
    players.set(pair, (players.get(pair) ?? new Set()).add(player));
  for (const { player, picked, offered } of listMisses(answers, birds)) {
    add(pickedBy, picked, player);
    for (const pair of offered) add(offeredTo, pair, player);
  }
  const isEnough = (players: Map<string, Set<string>>, pair: string) =>
    (players.get(pair)?.size ?? 0) >= fewestPlayersForPart;

  const listed = new Set(
    birds.flatMap(({ id, lookAlikes }) => lookAlikes.map((other) => keyOf(id, other))),
  );
  const weights = [...weighPairs(answers, birds)].sort(([a], [b]) => (a < b ? -1 : 1));
  const toPair = ([pair]: [string, PairWeight]) => pair.split(' ') as [string, string];
  return {
    added: weights
      .filter(
        ([pair, { value, error }]) =>
          !listed.has(pair) && value - certainty * error >= enough && isEnough(pickedBy, pair),
      )
      .map(toPair),
    removed: weights
      .filter(
        ([pair, { value, error }]) =>
          listed.has(pair) && value + certainty * error < enough && isEnough(offeredTo, pair),
      )
      .map(toPair),
  };
}

/** The look-alikes of a bird after these changes, in the order of the hand-made list. */
export function applyLookAlikeChanges(
  { id, lookAlikes }: Pick<Taxon, 'id' | 'lookAlikes'>,
  { added, removed }: { added: readonly Pair[]; removed: readonly Pair[] },
): string[] {
  const othersIn = (pairs: readonly Pair[]) =>
    pairs.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));
  const gone = othersIn(removed);
  return [...new Set([...lookAlikes, ...othersIn(added)])].filter((other) => !gone.includes(other));
}
