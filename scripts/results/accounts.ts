import { gunzipSync } from 'node:zlib';
import { z } from 'zod';
import { privacyVersion } from '../../src/account/protocol';
import { recordsSchema } from '../../src/account/records';
import type { Taxon } from '../../src/content/schema';
import type { PlayerAnswers } from '../../src/engine/shared-answers';
import { toAnswer, type SharedAttempt } from '../../src/game/attempt';
import { databaseName, findDatabase } from '../service/config';

/*
 * Reads all players' answers from the database of the results service (D-099). The IDs of accounts
 * stay there. A player is only a number that tells which answers belong together.
 */

/** Runs a query on the database and returns the rows. */
export type Query = (sql: string, parameters: readonly (string | number)[]) => Promise<unknown[]>;

/** The first batch of an account stands for the player. Players must have agreed to this use. */
const nextBatches = `
  SELECT batches.seq, hex(batches.body) AS body,
    (SELECT MIN(seq) FROM batches AS own WHERE own.account = accounts.id) AS player,
    json_extract(accounts.profile, '$.startingLevel') AS level
  FROM batches JOIN accounts ON accounts.id = batches.account
  WHERE batches.seq > ? AND accounts.agreed >= ?
  ORDER BY batches.seq LIMIT ?`;

const rowSchema = z.object({
  seq: z.int(),
  body: z.string(),
  player: z.int(),
  level: z.enum(['beginner', 'average', 'expert']).nullable(),
});
type Row = z.infer<typeof rowSchema>;

function readAnswers({ seq, body }: Row): SharedAttempt[] {
  try {
    const text = gunzipSync(Buffer.from(body, 'hex')).toString();
    return recordsSchema.parse(JSON.parse(text)).answers;
  } catch {
    // The log of a workflow is public, so the message must not show what is in the batch.
    throw new Error(`Batch ${String(seq)} cannot be read`);
  }
}

/**
 * Everything that each player answered. Answers that arrive twice count once. When somebody signs
 * out and another player goes on with the progress on the device, the same answers are in both
 * accounts, and count for the one that had them first.
 */
export async function loadPlayers(
  query: Query,
  taxa: ReadonlyMap<string, Pick<Taxon, 'id' | 'group' | 'lookAlikes'>>,
  /** How many batches are read at once. */
  pageSize = 200,
): Promise<PlayerAnswers[]> {
  const players = new Map<number, { level: Row['level']; answers: SharedAttempt[] }>();
  const known = new Set<string>();
  let after = 0;
  for (;;) {
    const rows = z
      .array(rowSchema)
      .parse(await query(nextBatches, [after, privacyVersion, pageSize]));
    for (const row of rows) {
      const player = players.get(row.player) ?? { level: row.level, answers: [] };
      players.set(row.player, player);
      for (const answer of readAnswers(row)) {
        if (known.has(answer.id)) continue;
        known.add(answer.id);
        player.answers.push(answer);
      }
      after = row.seq;
    }
    if (rows.length < pageSize) break;
  }
  return [...players].map(([player, { level, answers }]) => ({
    player: String(player),
    level: level ?? undefined,
    answers: answers.map((answer) => toAnswer(answer, taxa)),
  }));
}

const responseSchema = z.object({ result: z.array(z.unknown()) });

/** Connects to the service's database at Cloudflare. */
export async function connect(account: string, token: string): Promise<Query> {
  const databases = `https://api.cloudflare.com/client/v4/accounts/${account}/d1/database`;
  async function ask(url: string, body?: unknown): Promise<unknown[]> {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      ...(body !== undefined && { method: 'POST', body: JSON.stringify(body) }),
    });
    if (!response.ok) throw new Error(`Cloudflare answered with ${String(response.status)}`);
    return responseSchema.parse(await response.json()).result;
  }
  const id = findDatabase(JSON.stringify(await ask(`${databases}?name=${databaseName}`)));
  if (!id) throw new Error(`There is no database ${databaseName}`);
  return async (sql, params) => {
    const [answer] = await ask(`${databases}/${id}/query`, { sql, params });
    return z.object({ results: z.array(z.unknown()) }).parse(answer).results;
  };
}
