import type { SpeciesGroup } from '../content/schema';
import type { Subject } from '../content/traits';
import { guessOf, isAbout, type Answer, type AnsweredPart } from './answer';
import { chanceOfRight, luckyGuess } from './chance';
import { rateDifficulty, type Asked, type Corrections, type EngineCard } from './difficulty';
import { correct, sum, weigh, type Estimate } from './estimate';
import { averageCard } from './first-guesses';
import { glimpse, practice, recall, type Memory } from './memory';

/*
 * What a player brings (DESIGN.md §4.3, D-038): skill, memory of the bird, and memory of the photo.
 * All of it is worked out by replaying the player's answers (D-031).
 */

export interface Player {
  skill: {
    overall: Estimate;
    /** Adjustments. They start at zero. */
    groups: Map<SpeciesGroup, Estimate>;
    subjects: Map<Subject, Estimate>;
  };
  /** By taxon ID. It helps to name the bird, not to tell its sex, age, or plumage. */
  birds: Map<string, Memory>;
  /** By photo ID: every photo that the player has seen, in any mode. */
  photos: Map<string, Memory>;
  /**
   * Taxon IDs of birds that the player could not name in a challenge, or shot by mistake, until they
   * are asked about them in learning mode (D-053).
   */
  toReview: Set<string>;
  /** How many answers the player gave in learning mode. */
  answers: number;
}

/** How a new player answers "How well do you know ducks?". */
export type StartingLevel = 'beginner' | 'average' | 'expert';

/**
 * Right about four in ten, seven in ten, and nearly all average cards from four choices. What
 * players know does not change with the pack, so this is measured from the easiest view, and not
 * from zero, which can move (D-072).
 */
const startingSkill: Record<StartingLevel, number> = {
  beginner: 0.7 - averageCard,
  average: 3.7 - averageCard,
  expert: 6.7 - averageCard,
};
/** Players do not know themselves exactly. */
const startingVariance = 1.5;
/** Without an answer to go by. */
const unknownSkill: Estimate = { value: 1.7 - averageCard, variance: 4 };

/** How much one group or subject can differ from a player's overall skill, as a variance. */
const adjustmentVariance = 0.25;

/** Skill can change at any time, so it never becomes certain. Added with every answer. */
const drift = 0.01;

/** Below this, a bird on the average card is as good as unknown, so lower values mean nothing. */
export const lowestSkill = -2.3 - averageCard;

export function createPlayer(level?: StartingLevel): Player {
  const overall = level
    ? { value: startingSkill[level], variance: startingVariance }
    : { ...unknownSkill };
  return {
    skill: { overall, groups: new Map(), subjects: new Map() },
    birds: new Map(),
    photos: new Map(),
    toReview: new Set(),
    answers: 0,
  };
}

const adjustment: Estimate = { value: 0, variance: adjustmentVariance };

/** Skill for one subject in one group, without any memory. */
export function skillFor(
  { skill }: Player,
  { group }: { group: SpeciesGroup },
  subject: Subject,
): Estimate {
  return sum([
    skill.overall,
    skill.groups.get(group) ?? adjustment,
    skill.subjects.get(subject) ?? adjustment,
  ]);
}

const nothing: Estimate = { value: 0, variance: 0 };

function recallBird({ birds }: Player, { taxon }: EngineCard, subject: Subject, now: number) {
  return subject === 'species' ? recall(birds.get(taxon.id), now) : nothing;
}

/** A photo that the player has never seen adds nothing for certain. */
function recallPhoto({ photos }: Player, { photo }: EngineCard, now: number): Estimate {
  const memory = photos.get(photo);
  return memory ? recall(memory, now) : nothing;
}

/** How much the player's memory adds to their skill for one card. */
export function memoryFor(
  player: Player,
  card: EngineCard,
  subject: Subject,
  now: number,
): Estimate {
  return sum([recallBird(player, card, subject, now), recallPhoto(player, card, now)]);
}

/** Everything that the player brings to one part of a question. */
export function strengthFor(
  player: Player,
  card: EngineCard,
  subject: Subject,
  now: number,
): Estimate {
  return sum([skillFor(player, card.taxon, subject), memoryFor(player, card, subject, now)]);
}

/** The chance that the player gets one part of a question right. */
export function predict(
  player: Player,
  card: EngineCard,
  { asked, choiceCount }: { asked: Asked; choiceCount: number },
  now: number,
  corrections?: Corrections,
): number {
  const strength = strengthFor(player, card, asked.subject, now);
  const difficulty = rateDifficulty(card, asked, corrections);
  return chanceOfRight(strength.value - difficulty.value, luckyGuess(choiceCount));
}

/** Learns from one answer. Changes the player. */
export function learnFrom(
  player: Player,
  card: EngineCard,
  answer: Answer,
  corrections?: Corrections,
): void {
  const { photo, taxon } = card;
  const now = answer.answeredAt;
  const { overall, groups, subjects } = player.skill;
  const { harvest = 'right' } = answer;
  const remembered = harvest === 'right' && answer.parts.every(({ right }) => right);
  const photoMemory = player.photos.get(photo);
  let photoLeft = recallPhoto(player, card, now);
  const naming: AnsweredPart | undefined = answer.parts.find(isAbout('species'));

  // Challenges say nothing about skill, but the player has now seen the photo (D-037, D-041).
  if (answer.mode === 'learning') {
    player.answers += 1;
    player.skill.overall = { ...overall, variance: overall.variance + drift };
    let birdLeft = recallBird(player, card, 'species', now);
    for (const part of answer.parts) {
      const { subject } = part.asked;
      const isNaming = subject === 'species';
      const group = groups.get(taxon.group) ?? adjustment;
      const adjusted = subjects.get(subject) ?? adjustment;
      const difficulty = rateDifficulty(card, part.asked, corrections);
      const strength = sum([
        player.skill.overall,
        group,
        adjusted,
        isNaming ? birdLeft : nothing,
        photoLeft,
      ]);
      const evidence = weigh(strength.value - difficulty.value, guessOf(part), part.right);
      const total = strength.variance + difficulty.variance;

      const skill = correct(player.skill.overall, evidence, total);
      player.skill.overall = { ...skill, value: Math.max(lowestSkill, skill.value) };
      groups.set(taxon.group, correct(group, evidence, total));
      subjects.set(subject, correct(adjusted, evidence, total));
      if (isNaming) birdLeft = correct(birdLeft, evidence, total);
      photoLeft = correct(photoLeft, evidence, total);
    }
    if (naming) {
      player.toReview.delete(taxon.id);
      player.birds.set(taxon.id, practice(player.birds.get(taxon.id), birdLeft, naming.right, now));
    }
  } else if (harvest === 'bad-shot' || (naming && !naming.right)) {
    player.toReview.add(taxon.id);
  }
  if (!photoMemory) photoLeft = recall(undefined, now);
  player.photos.set(photo, practice(photoMemory, photoLeft, remembered, now));

  const { comparedWith } = answer;
  if (comparedWith && !player.photos.has(comparedWith)) {
    player.photos.set(comparedWith, glimpse(now));
  }
}

export interface ReplayOptions {
  level?: StartingLevel | undefined;
  corrections?: Corrections | undefined;
}

/** Works out the player from their answers, oldest first. Answers to unknown cards do not count. */
export function replayAnswers(
  answers: readonly Answer[],
  cards: ReadonlyMap<string, EngineCard>,
  { level, corrections }: ReplayOptions = {},
): Player {
  const player = createPlayer(level);
  for (const answer of [...answers].sort((a, b) => a.answeredAt - b.answeredAt)) {
    const card = cards.get(answer.card);
    if (card) learnFrom(player, card, answer, corrections);
  }
  return player;
}

/** After this many answers in learning mode, a player's skill is known (D-037). */
const answersUntilKnown = 30;

/** Whether the player's answers can say something about photos. */
export function isSkillKnown({ answers }: Player): boolean {
  return answers >= answersUntilKnown;
}
