import type { PhotoTags } from '../content/schema';

/* The rules of the five levels (DESIGN.md §2.2, D-033, D-034). */

export type Level = 1 | 2 | 3 | 4 | 5;

export interface LevelRules {
  level: Level;
  name: string;
  /** What the level adds to the photos and ways of answering of the levels before it. */
  description: string;
  /** The estimated skill that unlocks the level. */
  unlockSkill: number;
}

export const levels: readonly LevelRules[] = [
  {
    level: 1,
    name: 'Drakes up close',
    description: 'Close photos of drakes, and four choices that look different.',
    unlockSkill: 0,
  },
  {
    level: 2,
    name: 'Hens & drakes',
    description: 'Adds hens and other angles, and choices of the same kind of duck.',
    unlockSkill: 1150,
  },
  {
    level: 3,
    name: 'On the wing',
    description: 'Adds flight and dull plumages, and six choices with look-alikes.',
    unlockSkill: 1300,
  },
  {
    level: 4,
    name: 'At a distance',
    description: 'Adds far and backlit birds, and typing the name.',
    unlockSkill: 1450,
  },
  {
    level: 5,
    name: 'Expert',
    description: 'Adds young birds and poor light, and typing within 30 seconds.',
    unlockSkill: 1600,
  },
];

/** A way of answering. Each level adds one, and rounds mix those of the levels so far. */
export interface AnswerType {
  /** The level that adds it. */
  level: Level;
  format: 'choice' | 'typed';
  /** How many answers to choose from. Zero when the player types. */
  choiceCount: number;
  /** Where wrong answers come from first. Other species fill in when there are too few. */
  wrongAnswers: 'other-groups' | 'same-group' | 'look-alikes';
  /** Time to answer once the photo is visible, or null for no limit. */
  timeLimitMs: number | null;
}

/** The way of answering that a level adds. */
export function answerTypeOf(level: Level): AnswerType {
  const type = answerTypes.find((candidate) => candidate.level === level);
  if (!type) throw new Error(`Level ${String(level)} adds no way of answering`);
  return type;
}

const typed = { format: 'typed', choiceCount: 0, wrongAnswers: 'look-alikes' } as const;

export const answerTypes: readonly AnswerType[] = [
  { level: 1, format: 'choice', choiceCount: 4, wrongAnswers: 'other-groups', timeLimitMs: null },
  { level: 2, format: 'choice', choiceCount: 4, wrongAnswers: 'same-group', timeLimitMs: null },
  { level: 3, format: 'choice', choiceCount: 6, wrongAnswers: 'look-alikes', timeLimitMs: null },
  { level: 4, ...typed, timeLimitMs: null },
  { level: 5, ...typed, timeLimitMs: 30_000 },
];

/** A level cannot unlock before this many answers at the level below, so that luck is not enough. */
export const answersToUnlock = 20;

export function rulesOf(level: Level): LevelRules {
  const rules = levels.find((candidate) => candidate.level === level);
  if (!rules) throw new Error(`There is no level ${String(level)}`);
  return rules;
}

export function nextLevel(level: Level): LevelRules | undefined {
  return levels.find((candidate) => candidate.level === level + 1);
}

/** The level that first shows a photo with these tags. Higher levels show it too. */
export function photoLevel(tags: PhotoTags): Level {
  const { sex, age, plumage, pose, view, light, distance } = tags;
  if (age === 'juvenile' || plumage === 'juvenile' || light === 'low') return 5;
  if (distance === 'far' || light === 'backlit') return 4;
  if (pose === 'flying' || pose === 'other') return 3;
  if (plumage === 'eclipse' || plumage === 'other') return 3;
  if (view === 'above' || view === 'below') return 3;
  // An unknown sex often means that the sexes look alike, so it does not count against a photo.
  if (sex === 'female' || sex === 'mixed' || plumage === 'unknown') return 2;
  return distance === 'close' && view === 'side' ? 1 : 2;
}

/** How far the player has come. */
export interface Standing {
  /** The highest level the player may play. */
  unlocked: Level;
  /** Answers given at that level. */
  answers: number;
}

export const newStanding: Standing = { unlocked: 1, answers: 0 };

/** The player's standing after an answer at `level` that left them with this skill. */
export function updateStanding({ unlocked, answers }: Standing, level: Level, skill: number) {
  // An answer proves that its level was unlocked, even if ratings are worked out differently now.
  const standing: Standing =
    level > unlocked
      ? { unlocked: level, answers: 1 }
      : { unlocked, answers: level === unlocked ? answers + 1 : answers };
  const next = nextLevel(standing.unlocked);
  return next && standing.answers >= answersToUnlock && skill >= next.unlockSkill
    ? { unlocked: next.level, answers: 0 }
    : standing;
}
