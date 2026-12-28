import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
  WebAuthnError,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';
import { z } from 'zod';
import {
  newAccountSchema,
  pageSchema,
  passkeyDataSchema,
  privacyVersion,
  problemSchema,
  profileSchema,
  recoveryCodeSchema,
  savedSchema,
  sessionSchema,
  type NewAccount,
  type Problem,
  type Profile,
  type RecordPage,
  type Session,
} from './protocol';
import {
  boardSchema,
  dailyRoundSchema,
  nameChoicesSchema,
  type Board,
  type DailyAnswers,
  type DailyRound,
} from '../daily/protocol';
import { verdictSchema, type Verdict } from '../sharing/protocol';
import { reviewedSchema, type Review } from '../review/protocol';
import type { SharedRecords } from './records';

/* The app's side of the results service. Nothing else in the app contacts it. */

export const serviceUrl = 'https://duckdeck-accounts.obnubil8.click';

export type AccountTrouble =
  | Problem
  /** No connection, or the service does not answer. */
  | 'unreachable'
  /** The player closed the window of their phone or browser. */
  | 'canceled'
  /** Another device has a newer version of the app, whose records this one cannot read. */
  | 'outdated'
  /** The device already has a passkey for this account. */
  | 'has-passkey';

export class AccountError extends Error {
  readonly trouble: AccountTrouble;

  constructor(trouble: AccountTrouble, options?: ErrorOptions) {
    super(trouble, options);
    this.trouble = trouble;
  }
}

export function troubleOf(error: unknown): AccountTrouble {
  if (error instanceof AccountError) return error.trouble;
  console.error(error);
  return 'failed';
}

interface Sent {
  session?: string;
  body?: unknown;
}

async function send(route: string, { session, body }: Sent = {}): Promise<Response> {
  const [method, path = ''] = route.split(' ');
  let response: Response;
  try {
    response = await fetch(serviceUrl + path, {
      method,
      headers: {
        ...(session === undefined ? {} : { Authorization: `Bearer ${session}` }),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? null : JSON.stringify(body),
    });
  } catch (error) {
    throw new AccountError('unreachable', { cause: error });
  }
  if (response.ok) return response;
  const answer = problemSchema.safeParse(await response.json().catch(() => null));
  throw new AccountError(answer.success ? answer.data.problem : 'unreachable');
}

async function ask<T>(schema: z.ZodType<T>, route: string, sent?: Sent): Promise<T> {
  const response = await send(route, sent);
  const answer = schema.safeParse(await response.json());
  if (!answer.success) throw new AccountError('outdated', { cause: answer.error });
  return answer.data;
}

/** Waits for the player's fingerprint, face, or screen lock. */
async function askPlayer<T>(passkey: Promise<T>): Promise<T> {
  try {
    return await passkey;
  } catch (error) {
    if (
      error instanceof WebAuthnError &&
      error.code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED'
    ) {
      throw new AccountError('has-passkey', { cause: error });
    }
    const wasClosed =
      error instanceof Error && ['NotAllowedError', 'AbortError'].includes(error.name);
    throw wasClosed ? new AccountError('canceled', { cause: error }) : error;
  }
}

async function makePasskey(route: string, sent: Sent) {
  const options = await ask(passkeyDataSchema, route, sent);
  // The browser checks the options itself.
  const optionsJSON = options as unknown as PublicKeyCredentialCreationOptionsJSON;
  return askPlayer(startRegistration({ optionsJSON }));
}

export function supportsPasskeys(): boolean {
  return browserSupportsWebAuthn();
}

/** Only for a player who has just agreed to the privacy note. */
export async function createAccount(profile: Profile): Promise<NewAccount> {
  const passkey = await makePasskey('POST /accounts/options', { body: { agreed: privacyVersion } });
  return ask(newAccountSchema, 'POST /accounts', { body: { passkey, profile } });
}

export async function signIn(): Promise<Session> {
  const options = await ask(passkeyDataSchema, 'POST /sessions/options');
  const optionsJSON = options as unknown as PublicKeyCredentialRequestOptionsJSON;
  const passkey = await askPlayer(startAuthentication({ optionsJSON }));
  return ask(sessionSchema, 'POST /sessions', { body: passkey });
}

export function signInWithCode(code: string): Promise<Session> {
  return ask(sessionSchema, 'POST /sessions/recovery', { body: { code } });
}

export async function addPasskey(session: string): Promise<void> {
  const passkey = await makePasskey('POST /account/passkeys/options', { session });
  await send('POST /account/passkeys', { session, body: passkey });
}

export async function renewRecoveryCode(session: string): Promise<string> {
  const answer = await ask(recoveryCodeSchema, 'POST /account/recovery-code', { session });
  return answer.recoveryCode;
}

export async function agree(session: string): Promise<void> {
  await send('POST /account/agreement', { session, body: { agreed: privacyVersion } });
}

export async function endSession(session: string): Promise<void> {
  await send('DELETE /session', { session });
}

export async function deleteAccount(session: string): Promise<void> {
  await send('DELETE /account', { session });
}

/** Adds what this device knows, and returns what all of the player's devices know. */
export function mergeProfile(session: string, profile: Profile): Promise<Profile> {
  return ask(profileSchema, 'POST /account/profile', { session, body: profile });
}

export function loadRecords(session: string, after: number): Promise<RecordPage> {
  return ask(pageSchema, `GET /records?after=${String(after)}`, { session });
}

/** Returns the new cursor of the device. */
export async function saveRecords(
  session: string,
  after: number,
  records: SharedRecords,
): Promise<number> {
  const route = `POST /records?after=${String(after)}`;
  return (await ask(savedSchema, route, { session, body: records })).cursor;
}

/** The daily challenge of a day. Players do not need an account for it. */
export function loadDailyRound(date: string): Promise<DailyRound> {
  return ask(dailyRoundSchema, `GET /daily?date=${date}`);
}

/** Null without an account. */
export function loadBoard(date: string, session: string | null): Promise<Board> {
  return ask(boardSchema, `GET /daily/board?date=${date}`, session === null ? {} : { session });
}

/** For players on the leaderboard. Only the first answers of a day count. */
export async function sendDailyAnswers(session: string, answers: DailyAnswers): Promise<void> {
  await send('POST /daily/score', { session, body: answers });
}

export async function loadNameChoices(session: string): Promise<string[]> {
  return (await ask(nameChoicesSchema, 'GET /account/names', { session })).names;
}

/** Puts the player on the leaderboard, or changes their name on it. */
export async function joinBoard(session: string, name: string): Promise<void> {
  await send('POST /account/name', { session, body: { name } });
}

/** Deletes the player's name and scores. */
export async function leaveBoard(session: string): Promise<void> {
  await send('DELETE /account/name', { session });
}

/** Tells DuckDeck about a photo on iNaturalist. The service checks it first (D-105). */
export function sharePhoto(session: string, observation: number): Promise<Verdict> {
  return ask(verdictSchema, 'POST /photos', { session, body: { observation } });
}

/** The uncertain photos that the player has already answered, on any device. */
export async function loadReviewed(session: string): Promise<string[]> {
  return (await ask(reviewedSchema, 'GET /reviews', { session })).photos;
}

/** Sends what the player says about an uncertain photo (D-106). */
export async function sendReview(session: string, review: Review): Promise<void> {
  await send('POST /reviews', { session, body: review });
}
