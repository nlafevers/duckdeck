import type { SavedSurvey } from '../survey/survey-log';
import { openDatabase } from './database';

export async function recordSurvey(survey: SavedSurvey): Promise<void> {
  const database = await openDatabase();
  await database.put('surveys', survey);
}

/** Every saved survey, oldest first. */
export async function listSurveys(): Promise<SavedSurvey[]> {
  const database = await openDatabase();
  const surveys = await database.getAll('surveys');
  return surveys.sort((a, b) => a.startedAt.localeCompare(b.startedAt));
}
