import {
  privacyVersion,
  profileSchema,
  type Account,
  type NewAccount,
  type Profile,
  type Session,
} from '../../src/account/protocol';
import { createRecoveryCode, readRecoveryCode } from '../../src/account/recovery-code';
import type { Env } from './env';
import type { NewPasskey } from './passkeys';
import { ServiceProblem } from './problem';
import { createSessionToken, hash } from './secrets';

export interface AccountRow {
  id: string;
  agreed: number;
  profile: string;
  records: number;
  used_month: string;
  /** The made-up name on the leaderboard, for players who have joined it. */
  name: string | null;
}

const columns = 'accounts.id, agreed, profile, records, accounts.used_month, name';

/** Such as "2026-12". */
export function toMonth(date: Date): string {
  return date.toISOString().slice(0, 7);
}

/** The start of the random ID. The player can give it to the maintainer to have it deleted. */
export function numberOf(id: string): string {
  return id.slice(0, 8).toUpperCase();
}

export function describeAccount({ id, agreed, profile }: AccountRow): Account {
  return {
    number: numberOf(id),
    agreed,
    profile: profileSchema.parse(JSON.parse(profile)),
  };
}

async function openSession(env: Env, row: AccountRow): Promise<Session> {
  const session = createSessionToken();
  await env.DB.prepare('INSERT INTO sessions (hash, account, used_month) VALUES (?, ?, ?)')
    .bind(await hash(session), row.id, toMonth(new Date()))
    .run();
  return { session, account: describeAccount(row) };
}

/** Creates an account for a player who has agreed to the privacy note, and signs them in. */
export async function createAccount(
  env: Env,
  { account, passkey }: { account: string; passkey: NewPasskey },
  profile: Profile,
): Promise<NewAccount> {
  const recoveryCode = createRecoveryCode();
  const month = toMonth(new Date());
  const row: AccountRow = {
    id: account,
    agreed: privacyVersion,
    profile: JSON.stringify(profile),
    records: 0,
    used_month: month,
    name: null,
  };
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO accounts (id, recovery_hash, agreed, profile, created_month, used_month)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).bind(row.id, await hash(recoveryCode), row.agreed, row.profile, month, month),
    insertPasskey(env, account, passkey),
  ]);
  return { ...(await openSession(env, row)), recoveryCode };
}

export function insertPasskey(env: Env, account: string, passkey: NewPasskey) {
  return env.DB.prepare(
    'INSERT INTO passkeys (id, account, public_key, counter, transports) VALUES (?, ?, ?, ?, ?)',
  ).bind(
    passkey.id,
    account,
    passkey.publicKey,
    passkey.counter,
    JSON.stringify(passkey.transports),
  );
}

export async function signInTo(env: Env, account: string): Promise<Session> {
  const row = await env.DB.prepare(`SELECT ${columns} FROM accounts WHERE id = ?`)
    .bind(account)
    .first<AccountRow>();
  if (!row) throw new ServiceProblem('unknown');
  return openSession(env, row);
}

export async function signInWithCode(env: Env, typed: string): Promise<Session> {
  const code = readRecoveryCode(typed);
  const row =
    code &&
    (await env.DB.prepare(`SELECT ${columns} FROM accounts WHERE recovery_hash = ?`)
      .bind(await hash(code))
      .first<AccountRow>());
  if (!row) throw new ServiceProblem('unknown');
  return openSession(env, row);
}

/** Replaces the recovery code. The old one stops working. */
export async function renewRecoveryCode(env: Env, { id }: AccountRow): Promise<string> {
  const code = createRecoveryCode();
  await env.DB.prepare('UPDATE accounts SET recovery_hash = ? WHERE id = ?')
    .bind(await hash(code), id)
    .run();
  return code;
}

/** The account of a request, and the hash of its session. */
export async function findAccount(
  env: Env,
  request: Request,
): Promise<{ row: AccountRow; session: string }> {
  const token = /^Bearer ([0-9a-f]{64})$/.exec(request.headers.get('Authorization') ?? '')?.[1];
  if (!token) throw new ServiceProblem('unknown');
  const session = await hash(token);
  const row = await env.DB.prepare(
    `SELECT ${columns} FROM sessions JOIN accounts ON accounts.id = sessions.account
     WHERE sessions.hash = ?`,
  )
    .bind(session)
    .first<AccountRow>();
  if (!row) throw new ServiceProblem('unknown');

  const month = toMonth(new Date());
  if (row.used_month !== month) {
    await env.DB.batch([
      env.DB.prepare('UPDATE accounts SET used_month = ? WHERE id = ?').bind(month, row.id),
      env.DB.prepare('UPDATE sessions SET used_month = ? WHERE hash = ?').bind(month, session),
    ]);
  }
  return { row, session };
}

export async function endSession(env: Env, session: string): Promise<void> {
  await env.DB.prepare('DELETE FROM sessions WHERE hash = ?').bind(session).run();
}

export async function agree(env: Env, { id }: AccountRow): Promise<void> {
  await env.DB.prepare('UPDATE accounts SET agreed = ? WHERE id = ?')
    .bind(privacyVersion, id)
    .run();
}

function unite(a: readonly string[], b: readonly string[]): string[] {
  return [...new Set([...a, ...b])];
}

/** Adds what a device knows. Nothing that the player earned on another one gets lost. */
export async function mergeProfile(env: Env, row: AccountRow, sent: Profile): Promise<Profile> {
  if (row.agreed < privacyVersion) throw new ServiceProblem('agreement');
  const { profile } = describeAccount(row);
  const merged: Profile = {
    startingLevel: sent.startingLevel ?? profile.startingLevel,
    awards: {
      mastered: unite(profile.awards.mastered, sent.awards.mastered),
      badges: unite(profile.awards.badges, sent.awards.badges),
      lookAlikeGroups: unite(profile.awards.lookAlikeGroups, sent.awards.lookAlikeGroups),
    },
  };
  const text = JSON.stringify(merged);
  if (text !== row.profile) {
    await env.DB.prepare('UPDATE accounts SET profile = ? WHERE id = ?').bind(text, row.id).run();
  }
  return merged;
}

/** Deletes the account and, because the tables refer to it, everything that belongs to it. */
export async function deleteAccount(env: Env, { id }: AccountRow): Promise<void> {
  await env.DB.prepare('DELETE FROM accounts WHERE id = ?').bind(id).run();
}
