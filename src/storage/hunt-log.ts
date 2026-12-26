import type { SavedHunt } from '../game/hunt-log';
import { openDatabase } from './database';

/** Saves a hunt, or replaces what was saved while it went on. */
export async function recordHunt(hunt: SavedHunt): Promise<void> {
  const database = await openDatabase();
  await database.put('hunts', hunt);
}

/** Every saved hunt, oldest first. */
export async function listHunts(): Promise<SavedHunt[]> {
  const database = await openDatabase();
  const hunts = await database.getAll('hunts');
  return hunts.sort((a, b) => a.startedAt.localeCompare(b.startedAt));
}
