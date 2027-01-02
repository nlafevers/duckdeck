import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { describe, expect, it } from 'vitest';
import { makeAttempt } from '../content/fixtures';
import { defaultSurvey } from '../survey/survey';
import type { SavedSurvey } from '../survey/survey-log';
import { listAttempts } from './attempt-log';
import { listHunts } from './hunt-log';
import { listSurveys, recordSurvey } from './survey-log';

function makeSurvey(startedAt: string): SavedSurvey {
  return {
    formatVersion: 1,
    id: crypto.randomUUID(),
    player: crypto.randomUUID(),
    ...defaultSurvey,
    shown: 10,
    species: [{ taxon: 'mallard', seen: { birds: 3 }, reported: { birds: 2 } }],
    value: 14.4,
    score: 9.6,
    startedAt,
    reportedAt: startedAt,
    appVersion: '1.0.0',
    engineVersion: 3,
  };
}

describe('the survey log', () => {
  it('is added to the database of earlier versions, which keeps its answers', async () => {
    const attempt = makeAttempt();
    const earlier = await openDB('duckdeck', 2, {
      upgrade(database) {
        database.createObjectStore('attempts', { keyPath: 'id' });
        database.createObjectStore('hunts', { keyPath: 'id' });
      },
    });
    await earlier.add('attempts', attempt);
    earlier.close();
    expect(await listSurveys()).toEqual([]);
    expect(await listHunts()).toEqual([]);
    expect(await listAttempts()).toEqual([attempt]);
  });

  it('keeps surveys, oldest first', async () => {
    const later = makeSurvey('2026-12-27T12:00:00.000Z');
    const survey = makeSurvey('2026-12-26T12:00:00.000Z');
    await recordSurvey(later);
    await recordSurvey(survey);
    expect(await listSurveys()).toEqual([survey, later]);
  });
});
