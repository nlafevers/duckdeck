// @vitest-environment node
import { readdir, readFile } from 'node:fs/promises';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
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
import {
  boardSchema,
  dailyRoundSchema,
  nameChoicesSchema,
  type DailyRound,
} from '../../src/daily/protocol';
import { makePool } from '../../src/daily/fixtures';
import { mostRecords, toShared, type SharedRecords } from '../../src/account/records';
import { makeAttempt, makeAttemptV2 } from '../../src/content/fixtures';
import { loadPlayers, type Query } from '../../scripts/results/accounts';
import { loadReviews } from '../../scripts/results/reviews';
import { collection } from '../../src/packs/collection';
import { reviewedSchema } from '../../src/review/protocol';
import { makeObservation } from '../../src/sharing/fixtures';
import { verdictSchema } from '../../src/sharing/protocol';
import { cleanUp } from '../src/clean-up';
import type { Env } from '../src/env';
import service from '../src/index';
import { sharedTaxa } from '../src/photos';
import { mostReviews } from '../src/reviews';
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
  for (const file of (await readdir('service/migrations')).sort()) {
    const schema = await readFile(`service/migrations/${file}`, 'utf8');
    const statements = schema.replace(/--.*$/gm, '').split(';');
    await env.DB.batch(
      statements.filter((text) => text.trim() !== '').map((text) => env.DB.prepare(text)),
    );
  }
});

afterAll(() => stop());

beforeEach(async () => {
  const generous = { limit: () => Promise.resolve({ success: true }) };
  env = { ...env, DB: env.DB, SIGN_IN_LIMIT: generous, ACCOUNT_LIMIT: generous };
  env.DAILY_LIMIT = generous;
  env.SHARE_LIMIT = generous;
  await env.DB.batch(
    ['accounts', 'challenges', 'rounds', 'shared_photos'].map((table) =>
      env.DB.prepare(`DELETE FROM ${table}`),
    ),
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

describe('the daily challenge', () => {
  const pool = makePool();
  const today = '2026-12-31';
  const loadPool = vi.fn(() => Promise.resolve(Response.json(pool)));

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${today}T18:00:00Z`) });
    loadPool.mockReset();
    vi.stubGlobal('fetch', loadPool);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const readRound = (date = today) => ask(dailyRoundSchema, `GET /daily?date=${date}`);
  const readBoard = (session?: string, date = today) =>
    ask(boardSchema, `GET /daily/board?date=${date}`, session === undefined ? {} : { session });

  /** Names the first birds right, and says "I don't know" to the others. */
  function answer({ date, questions }: DailyRound, right: number) {
    const answers = questions.map(({ card }, index) => {
      const known = pool.find((question) => question.card === card);
      return index < right ? (known?.taxon ?? null) : null;
    });
    return { body: { date, answers } };
  }

  async function join(): Promise<{ session: string; name: string }> {
    const { session } = (await signUp()).account;
    const { names } = await ask(nameChoicesSchema, 'GET /account/names', { session });
    const [name = ''] = names;
    expect((await send('POST /account/name', { session, body: { name } })).status).toBe(204);
    return { session, name };
  }

  it('is the same for everyone, and does not give the answers away', async () => {
    const [first, second] = await Promise.all([readRound(), readRound()]);
    expect(second).toEqual(first);
    expect(new Set(first.questions.map(({ card }) => card)).size).toBe(10);
    const raw = await (await send(`GET /daily?date=${today}`)).text();
    expect(raw).not.toMatch(/taxon|right/);

    // Also when the site changes during the day.
    loadPool.mockResolvedValue(Response.json(makePool(200).slice(100)));
    expect(await readRound()).toEqual(first);
  });

  it('has other photos the next day', async () => {
    const first = await readRound();
    const second = await readRound('2027-01-01');
    expect(second.id).not.toBe(first.id);
    const cards = new Set(first.questions.map(({ card }) => card));
    expect(second.questions.filter(({ card }) => cards.has(card))).toEqual([]);
  });

  it('is only there for days that it is somewhere', async () => {
    for (const date of ['2026-12-29', '2027-01-02', 'today', '']) {
      await expectProblem('invalid', `GET /daily?date=${date}`);
    }
    expect(await countRows('rounds')).toBe(0);
  });

  it('puts two players who joined on the leaderboard, and adds up their points itself', async () => {
    const [ann, ben] = [await join(), await join()];
    const round = await readRound();
    for (const [player, right] of [
      [ann, 10],
      [ben, 5],
    ] as const) {
      const sent = { session: player.session, ...answer(round, right) };
      expect((await send('POST /daily/score', sent)).status).toBe(204);
    }
    const board = await readBoard(ben.session);
    expect(board.name).toBe(ben.name);
    expect(board.week).toEqual(board.month);
    expect(board.week.players).toBe(2);
    expect(board.week.top.map(({ name, place }) => [name, place])).toEqual([
      [ann.name, 1],
      [ben.name, 2],
    ]);
    expect(board.week.own).toEqual({ place: 2, points: board.week.top[1]?.points });
    const perfect = round.questions.reduce(
      (sum, { card }) => sum + (pool.find((question) => question.card === card)?.right ?? 0),
      0,
    );
    expect(board.week.top[0]?.points).toBe(perfect);

    // Players without an account can look at it too.
    expect(await readBoard()).toMatchObject({ name: null, week: { players: 2, own: null } });
  });

  it('lets equal scores share a place', async () => {
    const round = await readRound();
    const players = [await join(), await join(), await join()];
    for (const [index, { session }] of players.entries()) {
      await send('POST /daily/score', { session, ...answer(round, index === 2 ? 0 : 10) });
    }
    const { week } = await readBoard(players[2]?.session);
    expect(week.top.map(({ place }) => place)).toEqual([1, 1, 3]);
    expect(week.own?.place).toBe(3);
  });

  it('counts only the first try', async () => {
    const { session } = await join();
    const round = await readRound();
    await send('POST /daily/score', { session, ...answer(round, 3) });
    const before = await readBoard(session);
    expect((await send('POST /daily/score', { session, ...answer(round, 10) })).status).toBe(204);
    expect(await readBoard(session)).toEqual(before);
  });

  it('adds up a week from Monday to Sunday, and a month', async () => {
    const { session } = await join();
    const pointsAfter = async (date: string) => {
      vi.setSystemTime(new Date(`${date}T18:00:00Z`));
      await send('POST /daily/score', { session, ...answer(await readRound(date), 0) });
      const { week, month } = await readBoard(session, date);
      return [week.own?.points, month.own?.points];
    };
    const each = 20;
    // A Thursday, the last day of the year; then Friday, Sunday, and Monday.
    expect(await pointsAfter('2026-12-31')).toEqual([each, each]);
    expect(await pointsAfter('2027-01-01')).toEqual([2 * each, each]);
    expect(await pointsAfter('2027-01-03')).toEqual([3 * each, 2 * each]);
    expect(await pointsAfter('2027-01-04')).toEqual([each, 3 * each]);
  });

  it('keeps players off the leaderboard who have not joined', async () => {
    const { session } = (await signUp()).account;
    await expectProblem('invalid', 'POST /daily/score', {
      session,
      ...answer(await readRound(), 10),
    });
    expect(await readBoard(session)).toMatchObject({ name: null, week: { players: 0, top: [] } });
  });

  it('takes only names from the list, and each one once', async () => {
    const { session, name } = await join();
    const other = (await signUp()).account.session;
    await expectProblem('taken', 'POST /account/name', { session: other, body: { name } });
    for (const typed of ['Pat Smith', 'Quiet Pintail', 'quiet pintail 42', '']) {
      await expectProblem('invalid', 'POST /account/name', { session, body: { name: typed } });
    }
    // Choosing the same name again is fine.
    expect((await send('POST /account/name', { session, body: { name } })).status).toBe(204);
  });

  it('forgets the name and the scores of a player who leaves, or deletes the account', async () => {
    const round = await readRound();
    for (const route of ['DELETE /account/name', 'DELETE /account']) {
      const { session } = await join();
      await send('POST /daily/score', { session, ...answer(round, 10) });
      expect(await countRows('totals')).toBe(2);
      expect((await send(route, { session })).status).toBe(204);
      expect(await countRows('scores')).toBe(0);
      expect(await countRows('totals')).toBe(0);
      expect((await readBoard()).week.top).toEqual([]);
    }
  });

  it('needs the agreement to the current privacy note', async () => {
    const { session, name } = await join();
    await env.DB.prepare('UPDATE accounts SET agreed = 2').run();
    await expectProblem('agreement', 'POST /daily/score', {
      session,
      ...answer(await readRound(), 10),
    });
    await expectProblem('agreement', 'POST /account/name', { session, body: { name } });
  });

  it('forgets old rounds and scores', async () => {
    const { session } = await join();
    await send('POST /daily/score', { session, ...answer(await readRound(), 10) });
    await cleanUp(env, new Date('2027-02-28T09:00:00Z'));
    expect(await countRows('scores')).toBe(1);
    await cleanUp(env, new Date('2027-03-10T09:00:00Z'));
    expect(await countRows('rounds')).toBe(0);
    expect(await countRows('scores')).toBe(0);
    expect(await countRows('totals')).toBe(0);
  });

  it('is not saved when the questions cannot be loaded', async () => {
    loadPool.mockResolvedValueOnce(new Response(null, { status: 404 }));
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await expectProblem('failed', `GET /daily?date=${today}`);
    report.mockRestore();
    expect((await readRound()).questions).toHaveLength(10);
  });
});

describe('sharing photos', () => {
  const askInaturalist = vi.fn<typeof fetch>();
  const answerWith = (...results: object[]) => {
    askInaturalist.mockImplementation(() => Promise.resolve(Response.json({ results })));
  };

  beforeEach(() => {
    askInaturalist.mockReset();
    vi.stubGlobal('fetch', askInaturalist);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const share = (session: string, observation = 123) =>
    ask(verdictSchema, 'POST /photos', { session, body: { observation } });

  it('puts a photo with an open license on the list, without saying who shared it', async () => {
    const { session } = (await signUp()).account;
    answerWith(makeObservation());
    expect(await share(session)).toEqual({
      result: 'shared',
      taxon: 'mallard',
      photos: 1,
      agreeing: 1,
    });
    const [request] = askInaturalist.mock.calls[0] ?? [];
    expect(request).toContain('https://api.inaturalist.org/v2/observations?id=123&');

    // Shared again, also by somebody else, it stays one entry.
    await share((await signUp()).account.session);
    const { results } = await env.DB.prepare('SELECT * FROM shared_photos').all();
    expect(results).toEqual([
      {
        seq: expect.any(Number) as number,
        observation: 123,
        taxon: 'mallard',
        month: expect.stringMatching(/^\d{4}-\d{2}$/) as string,
      },
    ]);
  });

  it('rejects photos without a license that fits', async () => {
    const { session } = (await signUp()).account;
    for (const license of [null, 'cc-by-nc', 'cc-by-sa', 'cc-by-nd', 'cc-by-nc-nd']) {
      answerWith(makeObservation({ photos: [{ license_code: license }] }));
      expect(await share(session)).toEqual({ result: 'license' });
    }
    expect(await countRows('shared_photos')).toBe(0);
  });

  it('says so when iNaturalist does not answer, or has no such observation', async () => {
    const { session } = (await signUp()).account;
    askInaturalist.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect(await share(session)).toEqual({ result: 'unreachable' });
    askInaturalist.mockResolvedValueOnce(new Response(null, { status: 429 }));
    expect(await share(session)).toEqual({ result: 'unreachable' });
    answerWith();
    expect(await share(session)).toEqual({ result: 'missing' });
    expect(await countRows('shared_photos')).toBe(0);
  });

  it('is for signed-in players who agreed to the privacy note, and takes only a number', async () => {
    const { session } = (await signUp()).account;
    const body = { observation: 123 };
    await expectProblem('unknown', 'POST /photos', { body });
    for (const observation of [-1, 0, 1.5, '123', 'https://example.com']) {
      await expectProblem('invalid', 'POST /photos', { session, body: { observation } });
    }
    await expectProblem('invalid', 'POST /photos', { session, body: { ...body, note: 'Hi' } });
    env.SHARE_LIMIT = { limit: () => Promise.resolve({ success: false }) };
    await expectProblem('busy', 'POST /photos', { session, body });
    await env.DB.prepare('UPDATE accounts SET agreed = 3').run();
    await expectProblem('agreement', 'POST /photos', { session, body });
    expect(askInaturalist).not.toHaveBeenCalled();
  });

  it('forgets the list after a year', async () => {
    answerWith(makeObservation());
    await share((await signUp()).account.session);
    const now = new Date();
    await cleanUp(env, now);
    expect(await countRows('shared_photos')).toBe(1);
    await cleanUp(env, new Date(now.getFullYear() + 1, now.getMonth() + 2, 1));
    expect(await countRows('shared_photos')).toBe(0);
  });

  it('knows every bird in DuckDeck', () => {
    expect(new Set(sharedTaxa.map(({ id }) => id))).toEqual(
      new Set(collection.map(({ id }) => id)),
    );
  });
});

describe('naming uncertain photos', () => {
  const review = { photo: 'mallard-inat-1', species: 'mallard', sex: 'hen', age: null };
  const readAll = async () => (await env.DB.prepare('SELECT * FROM reviews').all()).results;

  it('keeps one answer for each player and photo, the last one', async () => {
    const [first, second] = [(await signUp()).account, (await signUp()).account];
    const answers = [
      { session: first.session, body: review },
      { session: first.session, body: { ...review, species: 'gadwall' } },
      { session: second.session, body: { photo: review.photo, species: null } },
    ];
    for (const answer of answers) {
      expect((await send('POST /reviews', answer)).status).toBe(204);
    }
    const rows = await readAll();
    expect(rows).toHaveLength(2);
    expect(rows).toContainEqual({
      account: expect.any(String) as string,
      photo: 'mallard-inat-1',
      species: 'gadwall',
      sex: 'hen',
      age: null,
      eclipse: null,
    });
    const { session } = first;
    expect(await ask(reviewedSchema, 'GET /reviews', { session })).toEqual({
      photos: ['mallard-inat-1'],
    });
  });

  it('deletes them with the account', async () => {
    const { session } = (await signUp()).account;
    await send('POST /reviews', { session, body: review });
    await send('DELETE /account', { session });
    expect(await readAll()).toEqual([]);
  });

  it('takes nothing else, and only from players who agreed to the privacy note', async () => {
    const { session } = (await signUp()).account;
    await expectProblem('unknown', 'POST /reviews', { body: review });
    for (const change of [
      { species: 'Some text that a player typed' },
      { species: 'a'.repeat(101) },
      { sex: 'both' },
      { note: 'Hi' },
    ]) {
      await expectProblem('invalid', 'POST /reviews', { session, body: { ...review, ...change } });
    }
    await env.DB.prepare('UPDATE accounts SET agreed = ?')
      .bind(privacyVersion - 1)
      .run();
    await expectProblem('agreement', 'POST /reviews', { session, body: review });
    expect(await readAll()).toEqual([]);
  });

  it('stops when an account holds far more than there are photos', async () => {
    const { session } = (await signUp()).account;
    await env.DB.prepare(
      `WITH RECURSIVE numbers (n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM numbers WHERE n < ?)
       INSERT INTO reviews (account, photo) SELECT accounts.id, 'photo-' || n FROM accounts, numbers`,
    )
      .bind(mostReviews)
      .run();
    await expectProblem('full', 'POST /reviews', { session, body: review });
  });

  it('reach the monthly results with the number that the answers have, not the account', async () => {
    const [first, second] = [(await signUp()).account, (await signUp()).account];
    await send('POST /records?after=0', { session: second.session, body: makeRecords(1) });
    // The first player has not practiced yet, so nobody knows how good they are.
    for (const { session } of [first, second]) {
      await send('POST /reviews', { session, body: review });
    }
    const query: Query = async (sql, parameters) =>
      (
        await env.DB.prepare(sql)
          .bind(...parameters)
          .all()
      ).results;
    const [player] = await loadPlayers(query, new Map());
    expect(await loadReviews(query)).toEqual([
      { player: player?.player, photo: 'mallard-inat-1', species: 'mallard', sex: 'hen' },
    ]);

    await env.DB.prepare('UPDATE accounts SET agreed = ?')
      .bind(privacyVersion - 1)
      .run();
    expect(await loadReviews(query)).toEqual([]);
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
