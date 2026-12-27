import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeAttempt } from '../content/fixtures';
import type { Attempt } from '../game/attempt';
import type { SavedHunt } from '../game/hunt-log';
import { listAttempts, recordAttempt } from '../storage/attempt-log';
import { listHunts, recordHunt } from '../storage/hunt-log';
import { clearRecords, forgetSynced } from '../storage/synced-records';
import type { Profile } from './protocol';
import { countRecords, mostRecords, type SharedRecords } from './records';
import { AccountError } from './service';
import * as service from './service';
import { sync } from './sync';

vi.mock('./service', async (original) => ({
  ...(await original<typeof service>()),
  mergeProfile: vi.fn(),
  loadRecords: vi.fn(),
  saveRecords: vi.fn(),
}));

const player = crypto.randomUUID();
const profile: Profile = {
  startingLevel: null,
  awards: { mastered: [], badges: [], lookAlikeGroups: [] },
};

/** What the account holds, as the service would keep it. */
let batches: SharedRecords[];
let cursor: number;

/** Syncs this device. */
function run(options: { isCurrent?: () => boolean } = {}) {
  return sync(
    { session: 'secret', number: '1234ABCD', cursor },
    {
      player,
      profile,
      isCurrent: () => true,
      saveCursor: (reached) => {
        cursor = reached;
      },
      ...options,
    },
  );
}

/** Turns this device into another one, without anything on it. */
async function switchDevice() {
  await clearRecords();
  cursor = 0;
}

function answer(overrides: Partial<Attempt> = {}): Attempt {
  return { ...makeAttempt({ id: crypto.randomUUID() }), ...overrides } as Attempt;
}

const hunt: SavedHunt = {
  formatVersion: 1,
  id: crypto.randomUUID(),
  player: crypto.randomUUID(),
  region: 'maine',
  season: '2026-27',
  bags: ['ducks'],
  length: null,
  photoTime: null,
  decisionTime: null,
  showBag: true,
  naming: 'none',
  strictNaming: false,
  strict: false,
  badShotCost: 1,
  limit: 6,
  value: 7.2,
  shown: 1,
  legal: 1,
  taken: 1,
  misnamed: 0,
  badShots: 0,
  score: 1.2,
  end: null,
  startedAt: '2026-12-27T10:00:00.000Z',
  updatedAt: '2026-12-27T10:01:00.000Z',
  appVersion: '1.0.0',
  engineVersion: 3,
};

beforeEach(async () => {
  await clearRecords();
  batches = [];
  cursor = 0;
  vi.mocked(service.mergeProfile).mockReset().mockResolvedValue(profile);
  vi.mocked(service.loadRecords)
    .mockReset()
    .mockImplementation((_session, after) =>
      // One batch for each page.
      Promise.resolve({
        batches: batches.slice(after, after + 1),
        cursor: Math.min(after + 1, batches.length),
        done: after + 1 >= batches.length,
      }),
    );
  vi.mocked(service.saveRecords)
    .mockReset()
    .mockImplementation((_session, after, records) => {
      batches.push(records);
      return Promise.resolve(after === batches.length - 1 ? batches.length : after);
    });
});

describe('sync', () => {
  it('sends everything on the device once, and later only what is new', async () => {
    for (let i = 0; i < mostRecords + 20; i++) await recordAttempt(answer());
    await run();
    expect(batches.map(countRecords)).toEqual([mostRecords, 20]);

    await recordAttempt(answer());
    expect((await run()).received).toBe(0);
    expect(batches.map(countRecords)).toEqual([mostRecords, 20, 1]);
    await run();
    expect(batches).toHaveLength(3);
  });

  it('brings the answers to another device, as if they were given there', async () => {
    const first = answer({ answeredAt: '2026-12-01T10:00:00.000Z' });
    await recordAttempt({ ...first, typed: 'malard' } as Attempt);
    await run();
    await switchDevice();
    const own = answer({ answeredAt: '2026-12-02T10:00:00.000Z' });
    await recordAttempt(own);

    expect((await run()).received).toBe(1);
    expect(await listAttempts()).toEqual([{ ...first, player, typed: null }, own]);
    // Each answer is in the account once.
    expect(batches.map(({ answers }) => answers.map(({ id }) => id))).toEqual([
      [first.id],
      [own.id],
    ]);
  });

  it('does not send anything twice after signing in again', async () => {
    await recordAttempt(answer());
    await run();
    await forgetSynced();
    cursor = 0;
    expect((await run()).received).toBe(0);
    expect(batches).toHaveLength(1);
    expect(await listAttempts()).toHaveLength(1);
  });

  it('goes on where it broke off', async () => {
    for (let i = 0; i < mostRecords + 1; i++) await recordAttempt(answer());
    vi.mocked(service.saveRecords).mockImplementationOnce((_session, _after, records) => {
      batches.push(records);
      // The records arrived, but the reply did not.
      return Promise.reject(new AccountError('unreachable'));
    });
    await expect(run()).rejects.toThrow('unreachable');
    await run();
    const ids = batches.flatMap(({ answers }) => answers.map(({ id }) => id));
    expect(ids).toHaveLength(mostRecords + 1);
    expect(new Set(ids).size).toBe(mostRecords + 1);
  });

  it('sends a hunt again when it went on, and keeps its latest state', async () => {
    await recordHunt(hunt);
    await run();
    const later = { ...hunt, shown: 2, updatedAt: '2026-12-27T10:02:00.000Z' };
    await recordHunt(later);
    await run();
    expect(batches.map(({ hunts }) => hunts.map(({ shown }) => shown))).toEqual([[1], [2]]);

    await switchDevice();
    await run();
    expect(await listHunts()).toEqual([{ ...later, player }]);
    expect(batches).toHaveLength(2);
  });

  it('stops when the player signs out, so that nothing comes back to the device', async () => {
    await recordAttempt(answer());
    await run();
    await switchDevice();
    await expect(run({ isCurrent: () => false })).rejects.toThrow('canceled');
    expect(await listAttempts()).toEqual([]);
  });
});
