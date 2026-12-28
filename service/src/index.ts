import type { ScheduledController } from '@cloudflare/workers-types';
import { z } from 'zod';
import { agreementSchema, profileSchema } from '../../src/account/protocol';
import { dateSchema, nameSchema } from '../../src/daily/protocol';
import {
  agree,
  createAccount,
  deleteAccount,
  describeAccount,
  endSession,
  findAccount,
  insertPasskey,
  mergeProfile,
  renewRecoveryCode,
  signInTo,
  signInWithCode,
  type AccountRow,
} from './accounts';
import { cleanUp } from './clean-up';
import { readDailyRound, saveScore } from './daily';
import type { Env } from './env';
import { joinBoard, leaveBoard, offerNames, readBoard } from './leaderboard';
import { askForPasskey, offerPasskey, readNewPasskey, readPasskey } from './passkeys';
import { sharePhoto } from './photos';
import { ServiceProblem } from './problem';
import { readRecords, saveRecords } from './records';
import { listReviewed, saveReview } from './reviews';

/*
 * The results service (DESIGN.md §5.3): accounts for players who want one, with their answers. It
 * runs as a Cloudflare Worker.
 */

/** A batch of records takes about 65 KB. */
const largestBody = 300_000;

async function readBody(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > largestBody) throw new ServiceProblem('invalid');
  return JSON.parse(text) as unknown;
}

/** Up to where the device already has the records of the account. */
function readCursor(request: Request): number {
  const after = new URL(request.url).searchParams.get('after');
  return z.coerce.number().int().min(0).parse(after);
}

/** The day on the player's own clock. */
function readDate(request: Request): string {
  return dateSchema.parse(new URL(request.url).searchParams.get('date'));
}

type Handler = (env: Env, request: Request) => Promise<unknown>;
type AccountHandler = (
  env: Env,
  request: Request,
  account: AccountRow,
  session: string,
) => Promise<unknown>;

/** For players who have not signed in yet. Each one needs the player's address to stay in bounds. */
const signInRoutes: Record<string, Handler> = {
  /** Shows whether the service and its database work. */
  'GET /health': async (env) => {
    await env.DB.prepare('SELECT id FROM accounts LIMIT 1').all();
  },
  /** Only for a player who has agreed to the privacy note. Nothing about them is kept yet. */
  'POST /accounts/options': async (env, request) => {
    agreementSchema.parse(await readBody(request));
    return offerPasskey(env);
  },
  'POST /accounts': async (env, request) => {
    const { passkey, profile } = z
      .strictObject({ passkey: z.unknown(), profile: profileSchema })
      .parse(await readBody(request));
    return createAccount(env, await readNewPasskey(env, passkey), profile);
  },
  'POST /sessions/options': (env) => askForPasskey(env),
  'POST /sessions': async (env, request) =>
    signInTo(env, await readPasskey(env, await readBody(request))),
  'POST /sessions/recovery': async (env, request) => {
    const { code } = z.strictObject({ code: z.string().max(100) }).parse(await readBody(request));
    return signInWithCode(env, code);
  },
};

/** For everybody, also without an account. */
const dailyRoutes: Record<string, Handler> = {
  'GET /daily': async (env, request) => readDailyRound(env, readDate(request), new Date()),
  'GET /daily/board': async (env, request) => {
    const player = request.headers.has('Authorization') ? await findAccount(env, request) : null;
    return readBoard(env, readDate(request), player?.row ?? null);
  },
};

const accountRoutes: Record<string, AccountHandler> = {
  'GET /account': (_env, _request, account) => Promise.resolve(describeAccount(account)),
  'DELETE /account': (env, _request, account) => deleteAccount(env, account),
  'POST /account/agreement': async (env, request, account) => {
    agreementSchema.parse(await readBody(request));
    await agree(env, account);
  },
  'POST /account/profile': async (env, request, account) =>
    mergeProfile(env, account, profileSchema.parse(await readBody(request))),
  'POST /account/recovery-code': async (env, _request, account) => ({
    recoveryCode: await renewRecoveryCode(env, account),
  }),
  'POST /account/passkeys/options': (env, _request, account) => offerPasskey(env, account.id),
  'POST /account/passkeys': async (env, request, account) => {
    const made = await readNewPasskey(env, await readBody(request));
    if (made.account !== account.id) throw new ServiceProblem('unknown');
    await insertPasskey(env, account.id, made.passkey).run();
  },
  'GET /account/names': (env) => offerNames(env),
  'POST /account/name': async (env, request, account) =>
    joinBoard(env, account, nameSchema.parse(await readBody(request)).name),
  'DELETE /account/name': (env, _request, account) => leaveBoard(env, account),
  'POST /daily/score': async (env, request, account) =>
    saveScore(env, account, await readBody(request), new Date()),
  'POST /photos': async (env, request, account) =>
    sharePhoto(env, account, await readBody(request)),
  'GET /reviews': (env, _request, account) => listReviewed(env, account),
  'POST /reviews': async (env, request, account) =>
    saveReview(env, account, await readBody(request)),
  'DELETE /session': (env, _request, _account, session) => endSession(env, session),
  'POST /records': async (env, request, account) =>
    saveRecords(env, account, await readBody(request), readCursor(request)),
  'GET /records': async (env, request, account) =>
    new Response(await readRecords(env, account, readCursor(request))),
};

async function answer(env: Env, request: Request): Promise<Response> {
  const route = `${request.method} ${new URL(request.url).pathname}`;
  const signInRoute = signInRoutes[route];
  const dailyRoute = dailyRoutes[route];
  const accountRoute = accountRoutes[route];
  let result: unknown;
  if (signInRoute) {
    const key = request.headers.get('CF-Connecting-IP') ?? '';
    const { success } = await env.SIGN_IN_LIMIT.limit({ key });
    if (!success) throw new ServiceProblem('busy');
    result = await signInRoute(env, request);
  } else if (dailyRoute) {
    const key = request.headers.get('CF-Connecting-IP') ?? '';
    const { success } = await env.DAILY_LIMIT.limit({ key });
    if (!success) throw new ServiceProblem('busy');
    result = await dailyRoute(env, request);
  } else if (accountRoute) {
    const { row, session } = await findAccount(env, request);
    const { success } = await env.ACCOUNT_LIMIT.limit({ key: row.id });
    if (!success) throw new ServiceProblem('busy');
    result = await accountRoute(env, request, row, session);
  } else {
    throw new ServiceProblem('missing');
  }
  if (result instanceof Response) return result;
  return result === undefined ? new Response(null, { status: 204 }) : Response.json(result);
}

function toProblem(error: unknown): ServiceProblem {
  if (error instanceof ServiceProblem) return error;
  if (error instanceof z.ZodError || error instanceof SyntaxError) {
    return new ServiceProblem('invalid');
  }
  // The free plan's allowance for the day is used up. It starts again at midnight UTC.
  if (error instanceof Error && /daily|exceeded.*limit/i.test(error.message)) {
    return new ServiceProblem('busy');
  }
  console.error(error);
  return new ServiceProblem('failed');
}

function allow(response: Response, { APP_ORIGIN }: Env): Response {
  const allowed = new Response(response.body, response);
  allowed.headers.set('Access-Control-Allow-Origin', APP_ORIGIN);
  allowed.headers.set('Vary', 'Origin');
  allowed.headers.set('Cache-Control', 'no-store');
  return allowed;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      const headers = {
        'Access-Control-Allow-Methods': 'GET, POST, DELETE',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        'Access-Control-Max-Age': '86400',
      };
      return allow(new Response(null, { status: 204, headers }), env);
    }
    try {
      return allow(await answer(env, request), env);
    } catch (error) {
      const { problem, status } = toProblem(error);
      return allow(Response.json({ problem }, { status }), env);
    }
  },

  async scheduled(_controller: ScheduledController, env: Env) {
    await cleanUp(env, new Date());
  },
};
