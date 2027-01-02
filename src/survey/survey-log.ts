import { z } from 'zod';
import { appVersion } from '../app-version';
import { idSchema } from '../content/schema';
import { engineVersion } from '../engine/version';
import { photoTimes, surveyLengths, surveyNamings, type FiledSurvey } from './survey';

const countSchema = z.int().nonnegative().optional();
const countsSchema = z.strictObject({
  birds: countSchema,
  drakes: countSchema,
  hens: countSchema,
});

/*
 * One survey, as kept on the device next to the answers. The answers say which species the player
 * recognized. This holds the numbers and what the report earned (D-094).
 */
export const savedSurveySchema = z.strictObject({
  formatVersion: z.literal(1),
  /** The answers of the survey have this ID as their round. */
  id: z.uuid(),
  /** The same random ID as in the answers. */
  player: z.uuid(),
  length: z.literal(surveyLengths),
  photoTime: z.literal(photoTimes),
  naming: z.enum(surveyNamings),
  sexes: z.boolean(),
  /** How many photos went by before the report. */
  shown: z.int().nonnegative(),
  /** Every species that was there or was reported, by taxon ID. */
  species: z
    .array(z.strictObject({ taxon: idSchema, seen: countsSchema, reported: countsSchema }))
    .readonly(),
  /** The points for a report without a mistake. */
  value: z.number(),
  /** What the report earned. It never changes afterward, even when the rules do. */
  score: z.number(),
  startedAt: z.iso.datetime(),
  reportedAt: z.iso.datetime(),
  appVersion: z.string(),
  engineVersion: z.int().positive(),
});
export type SavedSurvey = z.infer<typeof savedSurveySchema>;

interface SurveyContext {
  player: string;
  startedAt: Date;
  reportedAt: Date;
}

export function createSavedSurvey(
  { survey, seen, lines, value, score }: FiledSurvey,
  { player, startedAt, reportedAt }: SurveyContext,
): SavedSurvey {
  return {
    formatVersion: 1,
    id: survey.id,
    player,
    ...survey.settings,
    shown: seen.length,
    species: lines.map(({ taxon, seen: there, reported }) => ({
      taxon: taxon.id,
      seen: there,
      reported,
    })),
    value,
    score,
    startedAt: startedAt.toISOString(),
    reportedAt: reportedAt.toISOString(),
    appVersion,
    engineVersion,
  };
}
