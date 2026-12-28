import { z } from 'zod';
import { privacyVersion } from '../../src/account/protocol';
import type { Query } from './accounts';

/*
 * Counts the accounts in use (D-112). An account keeps only the month in which it was last used, and
 * the database does the counting, so nothing about a single account leaves it.
 */

export interface Usage {
  /** Accounts used since the first day of this month. */
  thisMonth: number;
  /** Accounts used since the first day of last month. */
  sinceLastMonth: number;
  /** Accounts whose player has not agreed to the current privacy note yet, whenever they last played. */
  toAgree: number;
}

/** Only players who agreed to it are counted by month. */
const accountsSince = `
  SELECT COUNT(*) AS accounts FROM accounts WHERE used_month >= ? AND agreed >= ?`;

/** Reads nothing about these players but the version of the note that they agreed to (D-113). */
const accountsToAgree = `SELECT COUNT(*) AS accounts FROM accounts WHERE agreed < ?`;

/** The first day of a month in UTC, like the months in the database. */
function startOfMonth(now: Date, monthsAgo: number): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, 1));
}

export async function countUsage(query: Query, now: Date): Promise<Usage> {
  const count = async (...parameters: Parameters<Query>) =>
    z.tuple([z.object({ accounts: z.int() })]).parse(await query(...parameters))[0].accounts;
  const countSince = (day: Date) =>
    count(accountsSince, [day.toISOString().slice(0, 7), privacyVersion]);
  return {
    thisMonth: await countSince(startOfMonth(now, 0)),
    sinceLastMonth: await countSince(startOfMonth(now, 1)),
    toAgree: await count(accountsToAgree, [privacyVersion]),
  };
}

const dayFormat = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
});

/** As Markdown. */
export function describeUsage({ thisMonth, sinceLastMonth, toAgree }: Usage, now: Date): string {
  const line = (monthsAgo: number, accounts: number) =>
    `- Accounts used since ${dayFormat.format(startOfMonth(now, monthsAgo))}: ${String(accounts)}`;
  return [
    line(0, thisMonth),
    line(1, sinceLastMonth),
    `- Accounts that still have to agree to the current privacy note, not counted above: ${String(toAgree)}`,
  ].join('\n');
}
