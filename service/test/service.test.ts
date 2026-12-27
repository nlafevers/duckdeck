// @vitest-environment node
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getPlatformProxy } from 'wrangler';
import type { z } from 'zod';
import {
  newAccountSchema,
  pageSchema,
  privacyVersion,
  problemSchema,
  recoveryCodeSchema,
  savedSchema,
  sessionSchema,
  type NewAccount,
  type Profile,
} from '../../src/account/protocol';
import { mostRecords, toShared, type SharedRecords } from '../../src/account/records';
import { makeAttempt, makeAttemptV2 } from '../../src/content/fixtures';
import { loadPlayers } from '../../scripts/results/accounts';
import { cleanUp } from '../src/clean-up';
import type { Env } from '../src/env';
import service from '../src/index';
import { mostSavedRecords } from '../src/records';
import { createPasskey, type TestPasskey } from './authenticator';

const origin = 'https://nlafevers.github.io';
const noProfile: Profile = {
  startingLevel: null,
  awards: { mastered: [], badges: [], lookAlikeGroups: [] },
};

let env: Env;
let stop: () => Promise<void>;

beforeAll(async () => {
  const proxy = await getPlatformProxy<Env & Record<string, unknown>>({
    configPath: 'service/wrangler.jsonc',
    persist: false,
  });
  env = proxy.env;
  stop = proxy.dispose;
  const schema = await readFile('service/migrations/0001_accounts.sql', 'utf8');
  const statements = schema.replace(/--.*$/gm, '').split(';');
  await env.DB.batch(
    statements.filter((text) => text.trim() !== '').map((text) => env.DB.prepare(text)),
  );
});

afterAll(() => stop());

beforeEach(async () => {
  const generous = { limit: () => Promise.resolve({ success: true }) };
  env = { ...env, DB: env.DB, SIGN_IN_LIMIT: generous, ACCOUNT_LIMIT: generous };
  await env.DB.batch(
    ['accounts', 'challenges'].map((table) => env.DB.prepare(`DELETE FROM ${table}`)),
  );
});

interface Sent {
  body?: unknown;
  session?: string;
}

function send(route: string, { body, session }: Sent = {}): Promise<Response> {
  const [method = '', path = ''] = route.split(' ');
  return service.fetch(
    new Request(`https://service.example${path}`, {
      method,
      headers: session === undefined ? {} : { Authorization: `Bearer ${session}` },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    env,
  );
}

async function ask<T>(schema: z.ZodType<T>, route: string, sent?: Sent): Promise<T> {
  const response = await send(route, sent);
  expect(response.status, route).toBe(200);
  return schema.parse(await response.json());
}

async function expectProblem(problem: string, route: string, sent?: Sent) {
  const response = await send(route, sent);
  expect(problemSchema.parse(await response.json()).problem, route).toBe(problem);
}

// The options come from the library, so the tests only read what they need.
async function askOptions<T>(route: string, sent?: Sent): Promise<T> {
  const response = await send(route, sent);
  expect(response.status, route).toBe(200);
  return (await response.json()) as T;
}
interface NewOptions {
  challenge: string;
  rp: { id?: string };
  user: { name: string };
}
interface SignInOptions {
  challenge: string;
  rpId: string;
}

async function signUp(
  profile: Profile = noProfile,
): Promise<{ account: NewAccount; passkey: TestPasskey }> {
  const options = await askOptions<NewOptions>('POST /accounts/options', {
    body: { agreed: privacyVersion },
  });
  const passkey = await createPasskey(options, origin);
  const account = await ask(newAccountSchema, 'POST /accounts', {
    body: { passkey: passkey.registration, profile },
  });
  return { account, passkey };
}

function makeRecords(count: number): SharedRecords {
  const answers = Array.from({ length: count }, () => makeAttempt({ id: crypto.randomUUID() }));
  return toShared({ answers, hunts: [], surveys: [] });
}

async function countRows(table: string): Promise<number> {
  const row = await env.DB.prepare(`SELECT COUNT(*) AS count FROM ${table}`).first<{
    count: number;
  }>();
  return row?.count ?? 0;
}

describe('accounts', () => {
  it('are created with a passkey, once the player has agreed to the privacy note', async () => {
    await expectProblem('invalid', 'POST /accounts/options', { body: {} });
    await expectProblem('invalid', 'POST /accounts/options', { body: { agreed: 0 } });

    const { account } = await signUp({ ...noProfile, startingLevel: 'average' });
    expect(account.account).toMatchObject({
      agreed: privacyVersion,
      profile: { startingLevel: 'average' },
    });
    expect((await send('GET /account', { session: account.session })).status).toBe(200);
  });

  it('keep neither the session nor the recovery code in a form that opens them', async () => {
    const { account } = await signUp();
    const rows = await Promise.all(
      ['accounts', 'passkeys', 'sessions'].map((table) =>
        env.DB.prepare(`SELECT * FROM ${table}`).all(),
      ),
    );
    const saved = JSON.stringify(rows.map(({ results }) => results));
    expect(saved).not.toContain(account.session);
    expect(saved).not.toContain(account.recoveryCode);
  });

  it('open again with the same passkey', async () => {
    const { account, passkey } = await signUp();
    const options = await askOptions<SignInOptions>('POST /sessions/options');
    const answer = await passkey.sign(options);
    const again = await ask(sessionSchema, 'POST /sessions', { body: answer });
    expect(again.account.number).toBe(account.account.number);
    expect(again.session).not.toBe(account.session);

    // Someone who recorded the answer cannot use it a second time.
    await expectProblem('unknown', 'POST /sessions', { body: answer });
  });

  it('stay closed to other passkeys and other sites', async () => {
    const { passkey } = await signUp();
    const options = await askOptions<SignInOptions>('POST /sessions/options');
    const stranger = await createPasskey({ ...options, rp: { id: options.rpId } }, origin);
    await expectProblem('unknown', 'POST /sessions', { body: await stranger.sign(options) });

    const second = await askOptions<SignInOptions>('POST /sessions/options');
    const elsewhere = await passkey.sign(second, 'https://duckdeck.example');
    await expectProblem('unknown', 'POST /sessions', { body: elsewhere });

    // A signature of another passkey under the right name.
    const third = await askOptions<SignInOptions>('POST /sessions/options');
    const forged = { ...((await stranger.sign(third)) as object), id: passkey.id };
    await expectProblem('unknown', 'POST /sessions', { body: forged });
  });

  it('open with the recovery code, until there is a new one', async () => {
    const { account } = await signUp();
    const typed = account.recoveryCode.toLowerCase().replaceAll('-', ' ');
    const { session } = await ask(sessionSchema, 'POST /sessions/recovery', {
      body: { code: typed },
    });

    const { recoveryCode } = await ask(recoveryCodeSchema, 'POST /account/recovery-code', {
      session,
    });
    await expectProblem('unknown', 'POST /sessions/recovery', {
      body: { code: account.recoveryCode },
    });
    await ask(sessionSchema, 'POST /sessions/recovery', { body: { code: recoveryCode } });
    await expectProblem('unknown', 'POST /sessions/recovery', { body: { code: 'ABCD' } });
  });

  it('can have a passkey on a second device', async () => {
    const { account } = await signUp();
    const { session } = account;
    const options = await askOptions<NewOptions>('POST /account/passkeys/options', { session });
    const second = await createPasskey(options, origin);
    const body = second.registration;
    expect((await send('POST /account/passkeys', { session, body })).status).toBe(204);

    const signIn = await askOptions<SignInOptions>('POST /sessions/options');
    const again = await ask(sessionSchema, 'POST /sessions', { body: await second.sign(signIn) });
    expect(again.account.number).toBe(account.account.number);
  });

  it('do not take a passkey that was made for another account', async () => {
    const [mine, theirs] = [await signUp(), await signUp()];
    const options = await askOptions<NewOptions>('POST /account/passkeys/options', {
      session: theirs.account.session,
    });
    const { registration } = await createPasskey(options, origin);
    await expectProblem('unknown', 'POST /account/passkeys', {
      session: mine.account.session,
      body: registration,
    });
  });

  it('are closed on a device after signing out', async () => {
    const { account } = await signUp();
    expect((await send('DELETE /session', { session: account.session })).status).toBe(204);
    await expectProblem('unknown', 'GET /account', { session: account.session });
    await expectProblem('unknown', 'GET /account');
    await expectProblem('unknown', 'GET /account', { session: 'f'.repeat(64) });
  });

  it('are deleted with everything in them, and nothing else is', async () => {
    const [{ account }, other] = [await signUp(), await signUp()];
    const { session } = account;
    await send('POST /records?after=0', { session, body: makeRecords(3) });
    await send('POST /records?after=0', { session: other.account.session, body: makeRecords(2) });
    expect((await send('DELETE /account', { session })).status).toBe(204);

    await expectProblem('unknown', 'GET /account', { session });
    await expectProblem('unknown', 'POST /sessions/recovery', {
      body: { code: account.recoveryCode },
    });
    for (const table of ['accounts', 'passkeys', 'sessions', 'batches']) {
      expect(await countRows(table), table).toBe(1);
    }
  });

  it('collect what the player earned on every device', async () => {
    const { account } = await signUp({
      startingLevel: 'expert',
      awards: { mastered: ['mallard'], badges: [], lookAlikeGroups: ['teal'] },
    });
    const { session } = account;
    const response = await send('POST /account/profile', {
      session,
      body: {
        startingLevel: null,
        awards: {
          mastered: ['gadwall', 'mallard'],
          badges: ['atlantic/diver'],
          lookAlikeGroups: [],
        },
      },
    });
    expect(await response.json()).toEqual({
      startingLevel: 'expert',
      awards: {
        mastered: ['mallard', 'gadwall'],
        badges: ['atlantic/diver'],
        lookAlikeGroups: ['teal'],
      },
    });
  });
});

describe('records', () => {
  it('come back as they were sent, without what the player typed', async () => {
    const { account } = await signUp();
    const { session } = account;
    const answers = [makeAttempt({ id: crypto.randomUUID() }), makeAttemptV2()];
    const typed = { ...answers[0], typed: 'my name is Donald' };
    const sent = await send('POST /records?after=0', {
      session,
      body: { answers: [typed, answers[1]], hunts: [], surveys: [] },
    });
    expect(sent.status).toBe(200);

    const page = await ask(pageSchema, 'GET /records?after=0', { session });
    expect(page.batches).toEqual([toShared({ answers, hunts: [], surveys: [] })]);
    expect(page.done).toBe(true);
    expect(JSON.stringify(page)).not.toContain('Donald');
  });

  it('count once when the same batch arrives twice', async () => {
    const { account } = await signUp();
    const { session } = account;
    const body = makeRecords(5);
    await send('POST /records?after=0', { session, body });
    expect((await send('POST /records?after=0', { session, body })).status).toBe(200);
    expect((await ask(pageSchema, 'GET /records?after=0', { session })).batches).toHaveLength(1);
    const row = await env.DB.prepare('SELECT records FROM accounts').first();
    expect(row).toEqual({ records: 5 });
  });

  it('come in pages, and only the ones that a device does not have yet', async () => {
    const { account } = await signUp();
    const { session } = account;
    const batches = Array.from({ length: 6 }, () => makeRecords(mostRecords));
    for (const body of batches) await send('POST /records?after=0', { session, body });

    const first = await ask(pageSchema, 'GET /records?after=0', { session });
    expect(first.done).toBe(false);
    const second = await ask(pageSchema, `GET /records?after=${String(first.cursor)}`, { session });
    expect(second.done).toBe(true);
    expect([...first.batches, ...second.batches]).toEqual(batches);

    const none = await ask(pageSchema, `GET /records?after=${String(second.cursor)}`, { session });
    expect(none).toEqual({ batches: [], cursor: second.cursor, done: true });
  });

  it('need not come back to the device that sent them', async () => {
    const { session } = (await signUp()).account;
    const sendAfter = (cursor: number) =>
      ask(savedSchema, `POST /records?after=${String(cursor)}`, { session, body: makeRecords(1) });
    const first = await sendAfter(0);
    const second = await sendAfter(first.cursor);
    expect(second.cursor).toBeGreaterThan(first.cursor);
    // A device that has not seen those two still has to ask for them.
    expect(await sendAfter(0)).toEqual({ cursor: 0 });
  });

  it('are never shown to another account', async () => {
    const [mine, theirs] = [await signUp(), await signUp()];
    await send('POST /records?after=0', { session: mine.account.session, body: makeRecords(2) });
    const page = await ask(pageSchema, 'GET /records?after=0', {
      session: theirs.account.session,
    });
    expect(page.batches).toEqual([]);
  });

  it('are refused when they are damaged, empty, or too many', async () => {
    const { session } = (await signUp()).account;
    const [answer] = makeRecords(1).answers;
    const bad = [
      { answers: [{ ...answer, answeredAt: 'yesterday' }], hunts: [], surveys: [] },
      { answers: [], hunts: [], surveys: [] },
      makeRecords(mostRecords + 1),
      'answers',
    ];
    for (const body of bad)
      await expectProblem('invalid', 'POST /records?after=0', { session, body });
    expect(await countRows('batches')).toBe(0);
  });

  it('are refused until the player has agreed to a new privacy note', async () => {
    const { session } = (await signUp()).account;
    await env.DB.prepare('UPDATE accounts SET agreed = 0').run();
    const body = makeRecords(1);
    await expectProblem('agreement', 'POST /records?after=0', { session, body });
    await expectProblem('agreement', 'POST /account/profile', { session, body: noProfile });
    await send('POST /account/agreement', { session, body: { agreed: privacyVersion } });
    expect((await send('POST /records?after=0', { session, body })).status).toBe(200);
  });

  it('are refused when the account is full', async () => {
    const { session } = (await signUp()).account;
    await env.DB.prepare('UPDATE accounts SET records = ?').bind(mostSavedRecords).run();
    await expectProblem('full', 'POST /records?after=0', { session, body: makeRecords(1) });
  });
});

describe('the service', () => {
  it('lets only the app read its answers', async () => {
    const response = await send('OPTIONS /records');
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(origin);
    expect(response.headers.get('Access-Control-Allow-Headers')).toContain('Authorization');
    await expectProblem('missing', 'GET /');
  });

  it('refuses too many requests in a short time', async () => {
    const strict = { limit: () => Promise.resolve({ success: false }) };
    const { session } = (await signUp()).account;
    env = { ...env, SIGN_IN_LIMIT: strict, ACCOUNT_LIMIT: strict };
    await expectProblem('busy', 'POST /sessions/recovery', { body: { code: 'ABCD' } });
    await expectProblem('busy', 'GET /account', { session });
  });

  it('forgets challenges, sessions, and accounts that nobody uses', async () => {
    const { session } = (await signUp()).account;
    await send('POST /sessions/options');
    const day = 24 * 60 * 60 * 1000;
    await cleanUp(env, new Date(Date.now() + day));
    expect(await countRows('challenges')).toBe(0);
    expect((await send('GET /account', { session })).status).toBe(200);

    await cleanUp(env, new Date(Date.now() + 400 * day));
    await expectProblem('unknown', 'GET /account', { session });
    expect(await countRows('accounts')).toBe(1);

    await cleanUp(env, new Date(Date.now() + 1130 * day));
    expect(await countRows('accounts')).toBe(0);
    expect(await countRows('passkeys')).toBe(0);
  });
});

describe('answers for working out the results', () => {
  const load = (pageSize?: number) =>
    loadPlayers(
      async (sql, parameters) => {
        const { results } = await env.DB.prepare(sql)
          .bind(...parameters)
          .all();
        return results;
      },
      new Map(),
      pageSize,
    );
  const answersOf = (players: Awaited<ReturnType<typeof load>>) =>
    players.map(({ level, answers }) => ({ level, count: answers.length }));

  it('hold everything that each player answered, and not who it was', async () => {
    const [first, second] = [
      (await signUp({ ...noProfile, startingLevel: 'expert' })).account,
      (await signUp()).account,
    ];
    await send('POST /records?after=0', { session: first.session, body: makeRecords(3) });
    await send('POST /records?after=0', { session: second.session, body: makeRecords(2) });
    await send('POST /records?after=0', { session: first.session, body: makeRecords(4) });

    const players = await load();
    expect(answersOf(players)).toEqual([
      { level: 'expert', count: 7 },
      { level: undefined, count: 2 },
    ]);
    const { results } = await env.DB.prepare('SELECT id FROM accounts').all<{ id: string }>();
    for (const { id } of results) expect(JSON.stringify(players)).not.toContain(id);
  });

  it('come from every page', async () => {
    const { session } = (await signUp()).account;
    for (let batch = 0; batch < 5; batch++) {
      await send('POST /records?after=0', { session, body: makeRecords(1) });
    }
    expect(answersOf(await load(2))).toEqual([{ level: undefined, count: 5 }]);
  });

  it('count once when a second player goes on with the progress on a device', async () => {
    const [first, second] = [(await signUp()).account, (await signUp()).account];
    const { answers } = makeRecords(3);
    const more = makeRecords(1).answers;
    const body = { answers, hunts: [], surveys: [] };
    await send('POST /records?after=0', { session: first.session, body });
    await send('POST /records?after=0', {
      session: second.session,
      body: { ...body, answers: [...answers, ...more] },
    });
    expect(answersOf(await load()).map(({ count }) => count)).toEqual([3, 1]);
  });

  it('leave out players who have not agreed to the current privacy note', async () => {
    const { session } = (await signUp()).account;
    await send('POST /records?after=0', { session, body: makeRecords(3) });
    await env.DB.prepare('UPDATE accounts SET agreed = ?')
      .bind(privacyVersion - 1)
      .run();
    expect(await load()).toEqual([]);
  });

  it('are never part of an error message', async () => {
    const { session } = (await signUp()).account;
    await send('POST /records?after=0', { session, body: makeRecords(1) });
    await env.DB.prepare('UPDATE batches SET body = ?')
      .bind(new Uint8Array([1, 2, 3]))
      .run();
    await expect(load()).rejects.toThrow(/^Batch \d+ cannot be read$/);
  });
});
