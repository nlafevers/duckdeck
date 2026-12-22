import { z } from 'zod';
import { loadValue, saveValue } from './saved-value';

const storageKey = 'duckdeck.player';

/**
 * The random ID that is saved with every answer from this device (D-037). When the browser does not
 * allow storage, it lasts until the app closes.
 */
export function loadPlayerId(): string {
  const saved = loadValue(storageKey, z.uuid());
  if (saved) return saved;
  const created = crypto.randomUUID();
  saveValue(storageKey, created);
  return created;
}
