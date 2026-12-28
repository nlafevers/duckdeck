import { addDays } from '../../src/daily/dates';
import { toMonth } from './accounts';
import type { Env } from './env';

/** How long an account stays that nobody uses, and how long a device stays signed in unused. */
export const accountMonths = 36;
export const sessionMonths = 12;
/** How many days the rounds and scores of the daily challenge stay. */
export const dailyDays = 62;
/** Shared photos are on the list in the repository long before that. */
export const sharedPhotoMonths = 12;

function monthsBefore(now: Date, months: number): string {
  return toMonth(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months, 1)));
}

/** Deletes what is no longer needed (D-095). */
export async function cleanUp(env: Env, now: Date): Promise<void> {
  const firstDay = addDays(now.toISOString().slice(0, 10), -dailyDays);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM challenges WHERE expires < ?').bind(now.getTime()),
    env.DB.prepare('DELETE FROM sessions WHERE used_month < ?').bind(
      monthsBefore(now, sessionMonths),
    ),
    env.DB.prepare('DELETE FROM accounts WHERE used_month < ?').bind(
      monthsBefore(now, accountMonths),
    ),
    env.DB.prepare('DELETE FROM rounds WHERE date < ?').bind(firstDay),
    env.DB.prepare('DELETE FROM scores WHERE date < ?').bind(firstDay),
    env.DB.prepare('DELETE FROM totals WHERE starts < ?').bind(firstDay),
    env.DB.prepare('DELETE FROM shared_photos WHERE month < ?').bind(
      monthsBefore(now, sharedPhotoMonths),
    ),
  ]);
}
