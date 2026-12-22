import { z } from 'zod';
import { idSchema, type PackManifest } from '../content/schema';
import { isCorrect, type AnsweredQuestion } from './round';

/**
 * One answer, as kept in the attempt log (DESIGN.md §5.1). The Phase 3 server will accept the same
 * records, so any change to these fields needs a new format version.
 */
export const attemptSchema = z.strictObject({
  formatVersion: z.literal(1),
  id: z.uuid(),
  /** Shared by all answers in the same round. */
  round: z.uuid(),
  mode: z.enum(['standard']),
  level: z.int().min(1).max(5),
  pack: idSchema,
  packVersion: z.string(),
  card: idSchema,
  /** The right answer. */
  taxon: idSchema,
  /** The taxa offered, in the order shown. */
  choices: z.array(idSchema).min(2),
  /** The taxon the player chose. */
  answer: idSchema,
  correct: z.boolean(),
  answeredAt: z.iso.datetime(),
  /** Time from the photo appearing to the answer. */
  responseMs: z.int().nonnegative(),
});
export type Attempt = z.infer<typeof attemptSchema>;

export interface AttemptContext {
  round: string;
  manifest: PackManifest;
  responseMs: number;
  answeredAt: Date;
}

export function createAttempt(answered: AnsweredQuestion, context: AttemptContext): Attempt {
  const { question, answer } = answered;
  return {
    formatVersion: 1,
    id: crypto.randomUUID(),
    round: context.round,
    mode: 'standard',
    level: 1,
    pack: context.manifest.pack.id,
    packVersion: context.manifest.version,
    card: question.card.id,
    taxon: question.taxon.id,
    choices: question.choices.map(({ id }) => id),
    answer: answer.id,
    correct: isCorrect(answered),
    answeredAt: context.answeredAt.toISOString(),
    responseMs: Math.max(0, Math.round(context.responseMs)),
  };
}
