import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { describe, expect, it } from 'vitest';
import { makeAttempt } from '../content/fixtures';
import { defaultHunt } from '../game/hunt';
import { totalScore, type SavedHunt } from '../game/hunt-log';
import { listAttempts } from './attempt-log';
import { listHunts, recordHunt } from './hunt-log';

const { bags, ...options } = defaultHunt;

function makeHunt(overrides: Partial<SavedHunt> = {}): SavedHunt {
  return {
    formatVersion: 1,
    id: crypto.randomUUID(),
    player: crypto.randomUUID(),
    region: 'us-me',
    season: '2026-27',
    bags,
    ...options,
    limit: 6,
    value: 7.2,
    shown: 1,
    legal: 1,
    taken: 1,
    misnamed: 0,
    badShots: 0,
    score: 1.2,
    end: null,
    startedAt: '2026-12-26T12:00:00.000Z',
    updatedAt: '2026-12-26T12:01:00.000Z',
    appVersion: '1.0.0',
    engineVersion: 3,
    ...overrides,
  };
}

describe('the hunt log', () => {
  it('is added to the database of earlier versions, which keeps its answers', async () => {
    const attempt = makeAttempt();
    const earlier = await openDB('duckdeck', 1, {
      upgrade(database) {
        database.createObjectStore('attempts', { keyPath: 'id' });
      },
    });
    await earlier.add('attempts', attempt);
    earlier.close();
    expect(await listHunts()).toEqual([]);
    expect(await listAttempts()).toEqual([attempt]);
  });

  it('keeps each hunt once, as it was saved last, oldest first', async () => {
    const later = makeHunt({ startedAt: '2026-12-27T12:00:00.000Z', score: -7.2 });
    const hunt = makeHunt();
    await recordHunt(later);
    await recordHunt(hunt);
    const ended = { ...hunt, shown: 9, score: 3.4, end: 'full-bag' } as const;
    await recordHunt(ended);
    expect(await listHunts()).toEqual([ended, later]);
  });

  it('adds up to a total that can be below zero', () => {
    expect(totalScore([makeHunt({ score: 3.4 }), makeHunt({ score: -7.2 })])).toBe(-3.8);
    expect(totalScore([])).toBe(0);
  });
});
