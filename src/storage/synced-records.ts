import {
  countRecords,
  mostRecords,
  recordKinds,
  type DeviceRecords,
  type RecordKind,
} from '../account/records';
import type { Attempt } from '../game/attempt';
import type { SavedHunt } from '../hunt/hunt-log';
import type { SavedSurvey } from '../survey/survey-log';
import { openDatabase, type SyncedRecord } from './database';

/*
 * Which records on this device the player's account already has. A record that is not listed still
 * has to be sent (D-097).
 */

const stores = ['attempts', 'hunts', 'surveys', 'synced'] as const;

type DeviceRecord = Attempt | SavedHunt | SavedSurvey;

function mark(kind: RecordKind, record: DeviceRecord): SyncedRecord {
  const version = 'updatedAt' in record ? record.updatedAt : '';
  return { key: `${kind}/${record.id}`, version };
}

/** The records that the account does not have, but no more than fit into one request. */
export async function listUnsynced(): Promise<DeviceRecords> {
  const database = await openDatabase();
  const transaction = database.transaction(stores);
  const [answers, hunts, surveys, synced] = await Promise.all([
    transaction.objectStore('attempts').getAll(),
    transaction.objectStore('hunts').getAll(),
    transaction.objectStore('surveys').getAll(),
    transaction.objectStore('synced').getAll(),
  ]);
  const versions = new Map(synced.map(({ key, version }) => [key, version]));
  let room = mostRecords;
  function take<T extends DeviceRecord>(kind: RecordKind, records: readonly T[]): T[] {
    const missing = records.filter((record) => {
      const { key, version } = mark(kind, record);
      return versions.get(key) !== version;
    });
    const taken = missing.slice(0, room);
    room -= taken.length;
    return taken;
  }
  return {
    answers: take('answers', answers),
    hunts: take('hunts', hunts),
    surveys: take('surveys', surveys),
  };
}

export async function markSynced(records: DeviceRecords): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction('synced', 'readwrite');
  for (const kind of recordKinds) {
    for (const record of records[kind]) void transaction.store.put(mark(kind, record));
  }
  await transaction.done;
}

/**
 * Adds records from the account. What this device already has stays as it is, except for a hunt that
 * went on elsewhere. Returns how many were new.
 */
export async function addFromAccount(records: DeviceRecords): Promise<number> {
  if (countRecords(records) === 0) return 0;
  const database = await openDatabase();
  const transaction = database.transaction(stores, 'readwrite');
  const attempts = transaction.objectStore('attempts');
  const hunts = transaction.objectStore('hunts');
  const surveys = transaction.objectStore('surveys');
  const synced = transaction.objectStore('synced');
  let added = 0;
  for (const answer of records.answers) {
    if ((await attempts.getKey(answer.id)) === undefined) {
      await attempts.put(answer);
      added += 1;
    }
    await synced.put(mark('answers', answer));
  }
  for (const hunt of records.hunts) {
    const own = await hunts.get(hunt.id);
    if (!own || own.updatedAt < hunt.updatedAt) {
      await hunts.put(hunt);
      added += 1;
    }
    await synced.put(mark('hunts', hunt));
  }
  for (const survey of records.surveys) {
    if ((await surveys.getKey(survey.id)) === undefined) {
      await surveys.put(survey);
      added += 1;
    }
    await synced.put(mark('surveys', survey));
  }
  await transaction.done;
  return added;
}

/** Forgets what the account has, for when the player signs in to another one. */
export async function forgetSynced(): Promise<void> {
  const database = await openDatabase();
  await database.clear('synced');
}

/** Deletes all answers, hunts, and surveys from this device. */
export async function clearRecords(): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(stores, 'readwrite');
  await Promise.all([
    ...stores.map((store) => transaction.objectStore(store).clear()),
    transaction.done,
  ]);
}
