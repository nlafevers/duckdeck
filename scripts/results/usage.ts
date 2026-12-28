import { z } from 'zod';
import { privacyVersion } from '../../src/account/protocol';
import { fewestPlayersForPart } from '../../src/engine/many-players';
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
}

/** Players must have agreed to be counted. */
const accountsSince = `
  SELECT COUNT(*) AS accounts FROM accounts WHERE used_month >= ? AND agreed >= ?`;

/** The first day of a month in UTC, like the months in the database. */
function startOfMonth(now: Date, monthsAgo: number): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, 1));
}

export async function countUsage(query: Query, now: Date): Promise<Usage> {
  const countSince = async (day: Date) => {
    const rows = await query(accountsSince, [day.toISOString().slice(0, 7), privacyVersion]);
    return z.tuple([z.object({ accounts: z.int() })]).parse(rows)[0].accounts;
  };
  return {
    thisMonth: await countSince(startOfMonth(now, 0)),
    sinceLastMonth: await countSince(startOfMonth(now, 1)),
  };
}

const dayFormat = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
});

/** As Markdown. It becomes public, so it says nothing exact about fewer than five players. */
export function describeUsage({ thisMonth, sinceLastMonth }: Usage, now: Date): string {
  const line = (monthsAgo: number, accounts: number) => {
    const few = accounts < fewestPlayersForPart;
    const number = few ? `fewer than ${String(fewestPlayersForPart)}` : String(accounts);
    return `- Accounts used since ${dayFormat.format(startOfMonth(now, monthsAgo))}: ${number}`;
  };
  return [line(0, thisMonth), line(1, sinceLastMonth)].join('\n');
}
