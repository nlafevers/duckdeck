import { z } from 'zod';
import { attemptSchema, sharedAttemptSchema, type Attempt } from '../game/attempt';
import { savedHuntSchema, type SavedHunt } from '../hunt/hunt-log';
import { savedSurveySchema, type SavedSurvey } from '../survey/survey-log';

/*
 * What a player's account keeps of their play (DESIGN.md §5.3, D-097). The service checks every
 * record with the same schemas. Reading one drops the device's random ID and the exact text that
 * the player typed, because people can type anything.
 */

const sharedHuntSchema = savedHuntSchema.omit({ player: true }).strip();
const sharedSurveySchema = savedSurveySchema.omit({ player: true }).strip();

export const recordKinds = ['answers', 'hunts', 'surveys'] as const;
export type RecordKind = (typeof recordKinds)[number];

/** How many records are sent at once. The free plan allows little computing for each request. */
export const mostRecords = 100;

export const recordsSchema = z.strictObject({
  answers: z.array(sharedAttemptSchema),
  hunts: z.array(sharedHuntSchema),
  surveys: z.array(sharedSurveySchema),
});
export type SharedRecords = z.infer<typeof recordsSchema>;

export const batchSchema = recordsSchema.refine(
  (records) => countRecords(records) > 0 && countRecords(records) <= mostRecords,
  `must hold 1 to ${String(mostRecords)} records`,
);

export function countRecords(records: Record<RecordKind, readonly unknown[]>): number {
  return recordKinds.reduce((sum, kind) => sum + records[kind].length, 0);
}

/** The records as a device keeps them. */
export interface DeviceRecords {
  answers: readonly Attempt[];
  hunts: readonly SavedHunt[];
  surveys: readonly SavedSurvey[];
}

/** Leaves out what the account does not keep. */
export function toShared({ answers, hunts, surveys }: DeviceRecords): SharedRecords {
  return recordsSchema.parse({
    answers: answers.map((attempt) => sharedAttemptSchema.parse(attempt)),
    hunts: hunts.map((hunt) => sharedHuntSchema.parse(hunt)),
    surveys: surveys.map((survey) => sharedSurveySchema.parse(survey)),
  });
}

/** Records from another device, as this one would have saved them. */
export function toDevice({ answers, hunts, surveys }: SharedRecords, player: string) {
  return {
    answers: answers.map((attempt) =>
      attemptSchema.parse(
        attempt.formatVersion < 3 ? attempt : { ...attempt, player, typed: null },
      ),
    ),
    hunts: hunts.map((hunt): SavedHunt => ({ ...hunt, player })),
    surveys: surveys.map((survey): SavedSurvey => ({ ...survey, player })),
  };
}
