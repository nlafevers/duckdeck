import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type AuthenticatorTransport,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { isoBase64URL } from '@simplewebauthn/server/helpers';
import { z } from 'zod';
import { numberOf } from './accounts';
import type { Env } from './env';
import { ServiceProblem } from './problem';

/* Signing in with a fingerprint, a face, or the lock of the screen, through the browser (D-096). */

export interface NewPasskey {
  id: string;
  publicKey: string;
  counter: number;
  transports: readonly string[];
}

const minutesToAnswer = 10;

async function saveChallenge(env: Env, challenge: string, account: string | null): Promise<void> {
  const expires = Date.now() + minutesToAnswer * 60_000;
  await env.DB.prepare('INSERT INTO challenges (challenge, account, expires) VALUES (?, ?, ?)')
    .bind(challenge, account, expires)
    .run();
}

const clientDataSchema = z.object({ challenge: z.string() });

/** Finds the challenge that a passkey answers, and uses it up. */
async function takeChallenge(
  env: Env,
  clientDataJSON: string,
): Promise<{ challenge: string; account: string | null }> {
  const { challenge } = clientDataSchema.parse(
    JSON.parse(isoBase64URL.toUTF8String(clientDataJSON)),
  );
  const row = await env.DB.prepare(
    'DELETE FROM challenges WHERE challenge = ? AND expires > ? RETURNING challenge, account',
  )
    .bind(challenge, Date.now())
    .first<{ challenge: string; account: string | null }>();
  if (!row) throw new ServiceProblem('unknown');
  return row;
}

/** The domain that the passkeys belong to. */
function domainOf({ APP_ORIGIN }: Env): string {
  return new URL(APP_ORIGIN).hostname;
}

/** The checks fail with an error of their own when a passkey is for another site, for example. */
async function refuseWrong<T>(check: Promise<T>): Promise<T> {
  try {
    return await check;
  } catch {
    throw new ServiceProblem('unknown');
  }
}

/** Asks the browser for a new passkey, for a new account or one that the player is signed in to. */
export async function offerPasskey(env: Env, account: string = crypto.randomUUID()) {
  const { results } = await env.DB.prepare('SELECT id FROM passkeys WHERE account = ?')
    .bind(account)
    .all<{ id: string }>();
  const options = await generateRegistrationOptions({
    rpName: 'DuckDeck',
    rpID: domainOf(env),
    userID: new TextEncoder().encode(account),
    // The player sees this when they have several accounts.
    userName: `DuckDeck player ${numberOf(account)}`,
    attestationType: 'none',
    excludeCredentials: results,
    // Players do not type who they are, so the passkey has to know its account.
    authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
  });
  await saveChallenge(env, options.challenge, account);
  return options;
}

const registrationSchema = z.object({
  id: z.string(),
  response: z.object({ clientDataJSON: z.string() }),
});

/** Checks a new passkey. Returns the account that it was made for. */
export async function readNewPasskey(
  env: Env,
  sent: unknown,
): Promise<{ account: string; passkey: NewPasskey }> {
  const { response } = registrationSchema.parse(sent);
  const { challenge, account } = await takeChallenge(env, response.clientDataJSON);
  if (account === null) throw new ServiceProblem('unknown');
  const { verified, registrationInfo } = await refuseWrong(
    verifyRegistrationResponse({
      response: sent as RegistrationResponseJSON,
      expectedChallenge: challenge,
      expectedOrigin: env.APP_ORIGIN,
      expectedRPID: domainOf(env),
      requireUserVerification: false,
    }),
  );
  if (!verified) throw new ServiceProblem('unknown');
  const { id, publicKey, counter, transports = [] } = registrationInfo.credential;
  return {
    account,
    passkey: { id, publicKey: isoBase64URL.fromBuffer(publicKey), counter, transports },
  };
}

export async function askForPasskey(env: Env) {
  const options = await generateAuthenticationOptions({
    rpID: domainOf(env),
    userVerification: 'preferred',
  });
  await saveChallenge(env, options.challenge, null);
  return options;
}

interface PasskeyRow {
  account: string;
  public_key: string;
  counter: number;
  transports: string;
}

/** The account of the passkey that the player used. */
export async function readPasskey(env: Env, sent: unknown): Promise<string> {
  const { id, response } = registrationSchema.parse(sent);
  const { challenge, account } = await takeChallenge(env, response.clientDataJSON);
  const row = await env.DB.prepare('SELECT * FROM passkeys WHERE id = ?')
    .bind(id)
    .first<PasskeyRow>();
  if (!row || account !== null) throw new ServiceProblem('unknown');
  const { verified, authenticationInfo } = await refuseWrong(
    verifyAuthenticationResponse({
      response: sent as AuthenticationResponseJSON,
      expectedChallenge: challenge,
      expectedOrigin: env.APP_ORIGIN,
      expectedRPID: domainOf(env),
      requireUserVerification: false,
      credential: {
        id,
        publicKey: isoBase64URL.toBuffer(row.public_key),
        counter: row.counter,
        transports: JSON.parse(row.transports) as AuthenticatorTransport[],
      },
    }),
  );
  if (!verified) throw new ServiceProblem('unknown');
  if (authenticationInfo.newCounter !== row.counter) {
    await env.DB.prepare('UPDATE passkeys SET counter = ? WHERE id = ?')
      .bind(authenticationInfo.newCounter, id)
      .run();
  }
  return row.account;
}
