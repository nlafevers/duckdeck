import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Attempt } from '../game/attempt';

interface DuckDeckSchema extends DBSchema {
  attempts: { key: string; value: Attempt };
}

let connection: Promise<IDBPDatabase<DuckDeckSchema>> | undefined;

/** Opens the player's on-device database, or returns the connection that is already open. */
export function openDatabase(): Promise<IDBPDatabase<DuckDeckSchema>> {
  connection ??= openDB<DuckDeckSchema>('duckdeck', 1, {
    upgrade(database) {
      database.createObjectStore('attempts', { keyPath: 'id' });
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
