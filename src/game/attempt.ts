import { z } from 'zod';
import { idSchema } from '../content/schema';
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
  level: z.literal([1, 2, 3, 4, 5]),
  pack: idSchema,
  packVersion: z.string(),
  card: idSchema,
  /** The right answer. */
  taxon: idSchema,
  correct: z.boolean(),
  answeredAt: z.iso.datetime(),
  /** Time from the photo appearing to the answer. */
  responseMs: z.int().nonnegative(),
};

/** Written before DD-1.8, when every question had choices. */
const attemptV1Schema = z.strictObject({
  formatVersion: z.literal(1),
  ...sharedFields,
  choices: z.array(idSchema).min(2),
  answer: idSchema,
});

const attemptV2Schema = z.strictObject({
  formatVersion: z.literal(2),
  ...sharedFields,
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
    level: question.level,
    pack: question.pack,
    packVersion: question.packVersion,
    card: question.card.id,
    taxon: question.taxon.id,
    format: question.format,
    choices: question.choices.map(({ id }) => id),
    timeLimitMs: question.timeLimitMs,
    answer: answer?.id ?? null,
    correct: isCorrect(answered),
    answeredAt: context.answeredAt.toISOString(),
    responseMs: Math.max(0, Math.round(context.responseMs)),
  };
}
