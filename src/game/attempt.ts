import { z } from 'zod';
import { idSchema } from '../content/schema';
import type { QuestionType } from './difficulty';
import { isCorrect, type AnsweredQuestion } from './question';

/*
 * One answer, as kept in the attempt log (DESIGN.md §5.1, D-026). The Phase 3 server will accept
 * the same records, so any change to these fields needs a new format version.
 */

const sharedFields = {
  id: z.uuid(),
  /** Shared by all answers in the same round. */
  round: z.uuid(),
  mode: z.enum(['standard']),
  pack: idSchema,
  packVersion: z.string(),
  card: idSchema,
  /** The right answer. */
  taxon: idSchema,
  /** Whether every part of the answer was right. */
  correct: z.boolean(),
  answeredAt: z.iso.datetime(),
  /** Time from the photo appearing to the answer. */
  responseMs: z.int().nonnegative(),
};

/** Written before DD-1.8, when every question had choices. */
const attemptV1Schema = z.strictObject({
  formatVersion: z.literal(1),
  ...sharedFields,
  /** Always 1. Levels were dropped before there was a second one. */
  level: z.int().min(1).max(5),
  choices: z.array(idSchema).min(2),
  answer: idSchema,
});

const traitsSchema = z.strictObject({
  sex: z.enum(['drake', 'hen']).optional(),
  age: z.enum(['adult', 'young']).optional(),
  eclipse: z.enum(['yes', 'no']).optional(),
});

const questionTypeSchema = z.enum([
  'species',
  'species-age',
  'species-sex',
  'full',
]) satisfies z.ZodType<QuestionType>;

const attemptV2Schema = z.strictObject({
  formatVersion: z.literal(2),
  ...sharedFields,
  /** What the question asked. */
  type: questionTypeSchema,
  /** How hard the question was, on the scale of ratings. */
  difficulty: z.int(),
  /** The right answers about the traits asked for. */
  traits: traitsSchema,
  /** What the player answered about them. */
  answerTraits: traitsSchema,
  format: z.enum(['choice', 'typed']),
  /** The taxa offered, in the order shown. Empty when the player types. */
  choices: z.array(idSchema),
  timeLimitMs: z.int().positive().nullable(),
  /** The taxon the player answered, or null when they did not know or ran out of time. */
  answer: idSchema.nullable(),
});

export const attemptSchema = z.discriminatedUnion('formatVersion', [
  attemptV1Schema,
  attemptV2Schema,
]);
export type Attempt = z.infer<typeof attemptSchema>;

export interface AttemptContext {
  round: string;
  responseMs: number;
  answeredAt: Date;
}

export function createAttempt(answered: AnsweredQuestion, context: AttemptContext): Attempt {
  const { question, answer } = answered;
  return {
    formatVersion: 2,
    id: crypto.randomUUID(),
    round: context.round,
    mode: 'standard',
    pack: question.pack,
    packVersion: question.packVersion,
    card: question.card.id,
    taxon: question.taxon.id,
    type: question.type,
    difficulty: Math.round(question.difficulty),
    traits: question.traits,
    answerTraits: answered.traits,
    format: question.format,
    choices: question.choices.map(({ id }) => id),
    timeLimitMs: question.timeLimitMs,
    answer: answer?.id ?? null,
    correct: isCorrect(answered),
    answeredAt: context.answeredAt.toISOString(),
    responseMs: Math.max(0, Math.round(context.responseMs)),
  };
}

/** Whether the species was right, even if another part of the answer was not. */
export function namedSpecies({ answer, taxon }: Attempt): boolean {
  return answer === taxon;
}
