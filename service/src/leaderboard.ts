import { privacyVersion } from '../../src/account/protocol';
import { createPlayerName } from '../../src/daily/names';
import type { Board, Ranking } from '../../src/daily/protocol';
import type { AccountRow } from './accounts';
import { listPeriods, type Period } from './daily';
import type { Env } from './env';
import { ServiceProblem } from './problem';

/* The leaderboard of the daily challenge (D-104). Only players who joined it are on it. */

const shownPlayers = 10;
const offeredNames = 5;

/** Names that nobody has yet. */
export async function offerNames(env: Env): Promise<{ names: string[] }> {
  // More than needed, because some may be taken.
  const names = [...new Set(Array.from({ length: 4 * offeredNames }, () => createPlayerName()))];
  const { results } = await env.DB.prepare(
    `SELECT name FROM accounts WHERE name IN (${names.map(() => '?').join(', ')})`,
  )
    .bind(...names)
    .all<{ name: string }>();
  const taken = new Set(results.map(({ name }) => name));
  return { names: names.filter((name) => !taken.has(name)).slice(0, offeredNames) };
}

/** Gives the player a name, or another one. Their scores stay theirs. */
export async function joinBoard(env: Env, { id, agreed }: AccountRow, name: string) {
  if (agreed < privacyVersion) throw new ServiceProblem('agreement');
  const { meta } = await env.DB.prepare(
    `UPDATE accounts SET name = ?1 WHERE id = ?2
     AND NOT EXISTS (SELECT 1 FROM accounts WHERE name = ?1 AND id <> ?2)`,
  )
    .bind(name, id)
    .run();
  if (meta.changes === 0) throw new ServiceProblem('taken');
}

/** Deletes the name and all scores of the player. */
export async function leaveBoard(env: Env, { id }: AccountRow): Promise<void> {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM scores WHERE account = ?').bind(id),
    env.DB.prepare('DELETE FROM totals WHERE account = ?').bind(id),
    env.DB.prepare('UPDATE accounts SET name = NULL WHERE id = ?').bind(id),
  ]);
}

async function rank(
  env: Env,
  { period, starts }: Period,
  account: AccountRow | null,
): Promise<Ranking> {
  const [best, players, own] = await env.DB.batch<{ name: string; points: number; place: number }>([
    env.DB.prepare(
      `SELECT name, points FROM totals JOIN accounts ON accounts.id = totals.account
       WHERE period = ? AND starts = ? ORDER BY points DESC LIMIT ${String(shownPlayers)}`,
    ).bind(period, starts),
    env.DB.prepare('SELECT COUNT(*) AS points FROM totals WHERE period = ? AND starts = ?').bind(
      period,
      starts,
    ),
    env.DB.prepare(
      `SELECT mine.points, 1 + (
         SELECT COUNT(*) FROM totals AS others
         WHERE others.period = mine.period AND others.starts = mine.starts
         AND others.points > mine.points
       ) AS place
       FROM totals AS mine WHERE account = ? AND period = ? AND starts = ?`,
    ).bind(account?.id ?? '', period, starts),
  ]);
  const top = best?.results ?? [];
  const [mine] = own?.results ?? [];
  return {
    players: players?.results[0]?.points ?? 0,
    top: top.map(({ name, points }) => ({
      name,
      points,
      place: 1 + top.findIndex((other) => other.points === points),
    })),
    own: mine ? { place: mine.place, points: mine.points } : null,
  };
}

/** The rankings of the week and the month that a day belongs to. */
export async function readBoard(
  env: Env,
  date: string,
  account: AccountRow | null,
): Promise<Board> {
  const [week, month] = listPeriods(date);
  return {
    name: account?.name ?? null,
    week: await rank(env, week, account),
    month: await rank(env, month, account),
  };
}
