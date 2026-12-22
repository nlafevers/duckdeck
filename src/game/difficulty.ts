import type { Card, Taxon } from '../content/schema';
import { traits, type Subject } from '../content/traits';

/*
 * How hard a question is, on the same scale as player ratings (DESIGN.md §4, D-034):
 *
 *   photo points (which depend on what is asked) + points for the question and answer types
 *
 * The photo points are the card's ratings, from src/content/rating.ts.
 */

/** What a question asks, from easiest to hardest. */
export const questionTypes = {
  species: ['species'],
  'species-age': ['species', 'age'],
  'species-sex': ['species', 'sex'],
  full: ['species', ...traits],
} as const satisfies Record<string, readonly Subject[]>;
export type QuestionType = keyof typeof questionTypes;

/** How the player names the species, from easiest to hardest. */
export type AnswerType = 'unlike' | 'same-group' | 'look-alikes' | 'typed' | 'timed';

/** Points for each pair of question and answer types. */
const points: Record<QuestionType, Record<AnswerType, number>> = {
  species: { unlike: 0, 'same-group': 75, 'look-alikes': 125, typed: 200, timed: 250 },
  'species-age': { unlike: 75, 'same-group': 150, 'look-alikes': 200, typed: 275, timed: 325 },
  'species-sex': { unlike: 75, 'same-group': 150, 'look-alikes': 200, typed: 275, timed: 325 },
  full: { unlike: 200, 'same-group': 275, 'look-alikes': 325, typed: 400, timed: 450 },
};

export interface AnswerRules {
  type: AnswerType;
  format: 'choice' | 'typed';
  /** How many answers to choose from. Zero when the player types. */
  choiceCount: number;
  /** Time to answer once the photo is visible, or null for no limit. */
  timeLimitMs: number | null;
}

export const answerRules: readonly AnswerRules[] = [
  { type: 'unlike', format: 'choice', choiceCount: 4, timeLimitMs: null },
  { type: 'same-group', format: 'choice', choiceCount: 4, timeLimitMs: null },
  { type: 'look-alikes', format: 'choice', choiceCount: 6, timeLimitMs: null },
  { type: 'typed', format: 'typed', choiceCount: 0, timeLimitMs: null },
  { type: 'timed', format: 'typed', choiceCount: 0, timeLimitMs: 30_000 },
];

/** With more choices than this, a lucky guess is unlikely. */
const fewChoices = 4;

export interface AskedQuestion {
  taxon: Taxon;
  type: QuestionType;
  format: 'choice' | 'typed';
  choices: readonly Pick<Taxon, 'id' | 'group'>[];
  timeLimitMs: number | null;
}

/** The answer type that a question really has, because a small deck can lack similar species. */
function answerTypeOf({ taxon, format, choices, timeLimitMs }: AskedQuestion): AnswerType {
  if (format === 'typed') return timeLimitMs === null ? 'typed' : 'timed';
  const hasSimilar = choices.some(
    ({ id, group }) => id !== taxon.id && (group === taxon.group || taxon.lookAlikes.includes(id)),
  );
  if (choices.length > fewChoices) return hasSimilar ? 'look-alikes' : 'same-group';
  return hasSimilar ? 'same-group' : 'unlike';
}

/** The points for how a question is asked and answered, without the photo. */
export function questionPoints(asked: AskedQuestion): number {
  return points[asked.type][answerTypeOf(asked)];
}

/** The photo's points for this kind of question, or null when its tags do not settle the answer. */
export function photoPoints({ ratings }: Card, type: QuestionType): number | null {
  const parts = questionTypes[type].map((subject) => ratings[subject]);
  // The hardest thing to tell decides. Asking for more than one is part of the question's points.
  return parts.reduce((most, part) =>
    most === null || part === null ? null : Math.max(most, part),
  );
}
