import { appVersion } from '../app-version';
import { engineVersion } from '../engine/version';
import type { FiledSurvey, SurveySettings } from './survey';
import type { Comparison } from './survey-score';

/*
 * One survey, as kept on the device next to the answers. The answers say which species the player
 * recognized. This holds the numbers and what the report earned (D-094).
 */
export interface SavedSurvey extends SurveySettings {
  formatVersion: 1;
  /** The answers of the survey have this ID as their round. */
  id: string;
  /** The same random ID as in the answers. */
  player: string;
  /** How many photos went by before the report. */
  shown: number;
  /** Every species that was there or was reported, by taxon ID. */
  species: readonly ({ taxon: string } & Comparison)[];
  /** The points for a report without a mistake. */
  value: number;
  /** What the report earned. It never changes afterward, even when the rules do. */
  score: number;
  startedAt: string;
  reportedAt: string;
  appVersion: string;
  engineVersion: number;
}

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
