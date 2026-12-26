import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Attempt } from '../game/attempt';
import type { SavedHunt } from '../game/hunt-log';

interface DuckDeckSchema extends DBSchema {
  attempts: { key: string; value: Attempt };
  hunts: { key: string; value: SavedHunt };
}

let connection: Promise<IDBPDatabase<DuckDeckSchema>> | undefined;

/** Opens the player's on-device database, or returns the connection that is already open. */
export function openDatabase(): Promise<IDBPDatabase<DuckDeckSchema>> {
  connection ??= openDB<DuckDeckSchema>('duckdeck', 2, {
    upgrade(database, oldVersion) {
      if (oldVersion < 1) database.createObjectStore('attempts', { keyPath: 'id' });
      if (oldVersion < 2) database.createObjectStore('hunts', { keyPath: 'id' });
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
