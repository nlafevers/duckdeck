import type { Attempt } from '../game/attempt';
import { openDatabase } from './database';

/** Saves one answer on the device. Rejects when the browser does not allow storage. */
export async function recordAttempt(attempt: Attempt): Promise<void> {
  const database = await openDatabase();
  await database.add('attempts', attempt);
}

/** Every saved answer, oldest first. */
export async function listAttempts(): Promise<Attempt[]> {
  const database = await openDatabase();
  const attempts = await database.getAll('attempts');
  return attempts.sort((a, b) => a.answeredAt.localeCompare(b.answeredAt));
}
