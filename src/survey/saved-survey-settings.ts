import { z } from 'zod';
import {
  defaultSurvey,
  photoTimes,
  surveyLengths,
  surveyNamings,
  type SurveySettings,
} from './survey';
import { loadValue, saveValue } from '../storage/saved-value';

const storageKey = 'duckdeck.survey';

const surveySchema = z.object({
  length: z.literal(surveyLengths),
  photoTime: z.literal(photoTimes),
  naming: z.enum(surveyNamings),
  sexes: z.boolean(),
});

/** How the player set up their last survey on this device, or the default. */
export function loadSurveySettings(): SurveySettings {
  return loadValue(storageKey, surveySchema) ?? defaultSurvey;
}

/** Saves the choices on this device. Returns false when the browser does not allow it. */
export function saveSurveySettings(settings: SurveySettings): boolean {
  return saveValue(storageKey, settings);
}
