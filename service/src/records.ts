import { privacyVersion } from '../../src/account/protocol';
import { batchSchema, countRecords } from '../../src/account/records';
import type { AccountRow } from './accounts';
import type { Env } from './env';
import { ServiceProblem } from './problem';
import { hash } from './secrets';

/** Far more than anyone plays, so that one account cannot fill the database. */
export const mostSavedRecords = 100_000;
/** How many records go into one page, at least when the next batch still fits. */
const pageSize = 400;

/** Compresses or expands. */
function transform(data: string | Uint8Array<ArrayBuffer>, stream: GenericTransformStream) {
  const { body } = new Response(data);
  if (!body) throw new Error('There is nothing to transform');
  return new Response(body.pipeThrough(stream as ReadableWritablePair<Uint8Array, Uint8Array>));
}

/**
 * Keeps records that a device sent. The same batch counts once, also when the device sends it again
 * because our reply got lost. When two devices send the same answer in different batches, readers
 * keep one of them, by its ID.
 *
 * @param after The cursor of the device: it has everything up to there.
 */
export async function saveRecords(
  env: Env,
  account: AccountRow,
  sent: unknown,
  after: number,
): Promise<{ cursor: number }> {
  if (account.agreed < privacyVersion) throw new ServiceProblem('agreement');
  const records = batchSchema.parse(sent);
  const count = countRecords(records);
  if (account.records + count > mostSavedRecords) throw new ServiceProblem('full');
  const text = JSON.stringify(records);
  const compressed = await transform(text, new CompressionStream('gzip')).arrayBuffer();
  const [, , newer] = await env.DB.batch<{ seq: number }>([
    env.DB.prepare(
      'INSERT OR IGNORE INTO batches (account, hash, records, body) VALUES (?, ?, ?, ?)',
    ).bind(account.id, await hash(text), count, compressed),
    // Only when the batch was new.
    env.DB.prepare('UPDATE accounts SET records = records + ? WHERE id = ? AND changes() > 0').bind(
      count,
      account.id,
    ),
    env.DB.prepare('SELECT seq FROM batches WHERE account = ? AND seq > ? LIMIT 2').bind(
      account.id,
      after,
    ),
  ]);
  // When another device sent something in between, this one still has to ask for it.
  const [own, other] = newer?.results ?? [];
  return { cursor: own && !other ? own.seq : after };
}

interface BatchRow {
  seq: number;
  records: number;
  body: number[];
}

/** The next records after the ones that a device already has, as the text of a `RecordPage`. */
export async function readRecords(env: Env, { id }: AccountRow, after: number): Promise<string> {
  // Batches are small, so a page rarely needs as many as this.
  const { results } = await env.DB.prepare(
    `SELECT seq, records, total FROM (
       SELECT seq, records, SUM(records) OVER (ORDER BY seq) AS total FROM (
         SELECT seq, records FROM batches WHERE account = ? AND seq > ? ORDER BY seq LIMIT 101
       )
     )`,
  )
    .bind(id, after)
    .all<{ seq: number; records: number; total: number }>();
  const fitting = results.slice(0, 100).filter(({ total }, i) => i === 0 || total <= pageSize);
  const last = fitting.at(-1)?.seq ?? after;
  const batches = await env.DB.prepare(
    'SELECT seq, records, body FROM batches WHERE account = ? AND seq > ? AND seq <= ? ORDER BY seq',
  )
    .bind(id, after, last)
    .all<BatchRow>();
  const texts = await Promise.all(
    batches.results.map(async ({ body }) => {
      return transform(new Uint8Array(body), new DecompressionStream('gzip')).text();
    }),
  );
  // The app checks what is in it, so there is no need to do that here too.
  return `{"batches":[${texts.join(',')}],"cursor":${String(last)},"done":${String(
    fitting.length === results.length,
  )}}`;
}
