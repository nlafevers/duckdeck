import type { Subject } from '../content/traits';
import { chanceOfKnowing } from './chance';
import { rateDifficulty, type Corrections, type EngineCard } from './difficulty';
import { fewestPlayersForPart } from './many-players';
import { isSkillKnown, strengthFor, type Player } from './player';

/*
 * Settles what an uncertain photo shows from the answers of players who were not told what is right
 * (D-106). Each answer counts by how likely the player is to know such a bird. The players' skill
 * comes from learning mode, so nobody has to say how good they are.
 */

/** Even the best players do not count as if they were always right. */
const mostKnowing = 0.9;
/**
 * The share of the guesses that a single wrong answer can attract. Players who do not know do not
 * pick at random: they fall for the same look-alike together.
 */
const temptation = 0.5;
/** How sure the answers have to make us. */
const certainty = 0.99;

/** How sure a label is that a photographer and at least one other person gave, before players vote. */
export const labelTrust = 0.8;

export interface Vote {
  player: Player;
  /** What the player says. Those who cannot tell do not vote. */
  given: string;
  /** Milliseconds since 1970. */
  votedAt: number;
}

export interface Question {
  /** The photo, with the species on its label. */
  card: EngineCard;
  subject: Subject;
  /**
   * How sure each answer is before anyone votes, adding up to 1 or less. What is missing is shared
   * by the answers that nobody expects.
   */
  before: ReadonlyMap<string, number>;
}

export interface Result {
  answer: string;
  /** How many players with a known skill gave this answer, and how many voted. */
  agreeing: number;
  voted: number;
  isClear: boolean;
}

/** The chance that the player knows the answer, and does not guess. */
function trustIn(
  { player, votedAt }: Vote,
  { card, subject }: Question,
  corrections?: Corrections,
): number {
  const way = subject === 'species' ? 'look-alikes' : 'both';
  const difficulty = rateDifficulty(card, { subject, way }, corrections);
  const strength = strengthFor(player, card, subject, votedAt);
  return Math.min(mostKnowing, chanceOfKnowing(strength.value - difficulty.value));
}

/** The answer that the votes support most, or null without votes that count. */
export function countVotes(
  votes: readonly Vote[],
  question: Question,
  corrections?: Corrections,
): Result | null {
  const counting = votes.filter(({ player }) => isSkillKnown(player));
  if (counting.length === 0) return null;
  const answers = new Set([...question.before.keys(), ...counting.map(({ given }) => given)]);
  const expected = [...question.before.values()].reduce((sum, chance) => sum + chance, 0);
  const unexpected = Math.max(
    0.001,
    (1 - expected) / Math.max(1, answers.size - question.before.size),
  );

  const scores = [...answers].map((answer) => {
    const own = counting.filter(({ given }) => given === answer);
    // How much more likely each vote is when the answer is right than when it is wrong.
    const support = own.reduce((sum, vote) => {
      const trust = trustIn(vote, question, corrections);
      return sum + Math.log(1 + trust / ((1 - trust) * temptation));
    }, 0);
    const before = question.before.get(answer) ?? unexpected;
    return { answer, agreeing: own.length, score: Math.log(before) + support };
  });
  const [best] = scores.sort((a, b) => b.score - a.score);
  if (!best) return null;
  // Relative to the best one, so that large sums do not overflow.
  const total = scores.reduce((sum, { score }) => sum + Math.exp(score - best.score), 0);
  return {
    answer: best.answer,
    agreeing: best.agreeing,
    voted: counting.length,
    isClear: 1 / total >= certainty && best.agreeing >= fewestPlayersForPart,
  };
}
