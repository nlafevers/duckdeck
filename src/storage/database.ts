import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Attempt } from '../game/attempt';
import type { SavedHunt } from '../hunt/hunt-log';
import type { SavedSurvey } from '../survey/survey-log';

/** A record that the player's account already has (D-097). */
export interface SyncedRecord {
  /** The kind and the ID, such as "answers/…". */
  key: string;
  /** Hunts are saved again while they go on. This says which state of it the account has. */
  version: string;
}

interface DuckDeckSchema extends DBSchema {
  attempts: { key: string; value: Attempt };
  hunts: { key: string; value: SavedHunt };
  surveys: { key: string; value: SavedSurvey };
  synced: { key: string; value: SyncedRecord };
}

let connection: Promise<IDBPDatabase<DuckDeckSchema>> | undefined;

/** Opens the player's on-device database, or returns the connection that is already open. */
export function openDatabase(): Promise<IDBPDatabase<DuckDeckSchema>> {
  connection ??= openDB<DuckDeckSchema>('duckdeck', 4, {
    upgrade(database, oldVersion) {
      if (oldVersion < 1) database.createObjectStore('attempts', { keyPath: 'id' });
      if (oldVersion < 2) database.createObjectStore('hunts', { keyPath: 'id' });
      if (oldVersion < 3) database.createObjectStore('surveys', { keyPath: 'id' });
      if (oldVersion < 4) database.createObjectStore('synced', { keyPath: 'key' });
    },
    blocking(_currentVersion, _blockedVersion, event) {
      // Another tab has a newer version of the app: let it upgrade, and reconnect when needed.
      connection = undefined;
      (event.target as IDBDatabase).close();
    },
    terminated() {
      connection = undefined;
    },
  }).catch((error: unknown) => {
    connection = undefined;
    throw error;
  });
  return connection;
}
