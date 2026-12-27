import { toMonth } from './accounts';
import type { Env } from './env';

/** How long an account stays that nobody uses, and how long a device stays signed in unused. */
export const accountMonths = 36;
export const sessionMonths = 12;

function monthsBefore(now: Date, months: number): string {
  return toMonth(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months, 1)));
}

/** Deletes what is no longer needed (D-095). */
export async function cleanUp(env: Env, now: Date): Promise<void> {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM challenges WHERE expires < ?').bind(now.getTime()),
    env.DB.prepare('DELETE FROM sessions WHERE used_month < ?').bind(
      monthsBefore(now, sessionMonths),
    ),
    env.DB.prepare('DELETE FROM accounts WHERE used_month < ?').bind(
      monthsBefore(now, accountMonths),
    ),
  ]);
}
