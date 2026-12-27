import { isoBase64URL, isoCBOR } from '@simplewebauthn/server/helpers';

/** Stands in for a phone that keeps passkeys. */

interface SignInRequest {
  challenge: string;
  rpId: string;
}

export interface TestPasskey {
  id: string;
  /** What the phone sends for a new passkey. */
  registration: unknown;
  /** Answers a request to sign in. */
  sign: (request: SignInRequest, origin?: string) => Promise<unknown>;
}

const encoder = new TextEncoder();

async function sha256(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', data));
}

function join(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  return new Uint8Array(parts.flatMap((part) => [...part]));
}

/** Signatures from phones are in DER, but Web Crypto makes plain pairs of numbers. */
function toDer(signature: Uint8Array): Uint8Array<ArrayBuffer> {
  const toInteger = (bytes: Uint8Array) => {
    const start = bytes.findIndex((byte) => byte !== 0);
    const digits = [...bytes.slice(start)];
    const positive = (digits[0] ?? 0) > 127 ? [0, ...digits] : digits;
    return [2, positive.length, ...positive];
  };
  const both = [...toInteger(signature.slice(0, 32)), ...toInteger(signature.slice(32))];
  return new Uint8Array([48, both.length, ...both]);
}

function clientData(type: string, challenge: string, origin: string): Uint8Array<ArrayBuffer> {
  return encoder.encode(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
}

export async function createPasskey(
  { challenge, rp }: { challenge: string; rp: { id?: string } },
  site: string,
): Promise<TestPasskey> {
  const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ]);
  const { x = '', y = '' } = await crypto.subtle.exportKey('jwk', keys.publicKey);
  const credential = crypto.getRandomValues(new Uint8Array(16));
  const id = isoBase64URL.fromBuffer(credential);
  const publicKey = isoCBOR.encode(
    new Map<number, number | Uint8Array>([
      [1, 2],
      [3, -7],
      [-1, 1],
      [-2, isoBase64URL.toBuffer(x)],
      [-3, isoBase64URL.toBuffer(y)],
    ]),
  );
  const present = 0x01 | 0x04;
  const authData = join(
    await sha256(encoder.encode(rp.id)),
    new Uint8Array([present | 0x40, 0, 0, 0, 0]),
    new Uint8Array(16),
    new Uint8Array([0, credential.length]),
    credential,
    publicKey,
  );
  const attestation = isoCBOR.encode(
    new Map<string, string | Map<string, never> | Uint8Array>([
      ['fmt', 'none'],
      ['attStmt', new Map<string, never>()],
      ['authData', authData],
    ]),
  );
  const shared = { id, rawId: id, type: 'public-key', clientExtensionResults: {} };
  return {
    id,
    registration: {
      ...shared,
      response: {
        clientDataJSON: isoBase64URL.fromBuffer(clientData('webauthn.create', challenge, site)),
        attestationObject: isoBase64URL.fromBuffer(attestation),
        transports: ['internal'],
      },
    },
    sign: async (request, origin = site) => {
      const data = clientData('webauthn.get', request.challenge, origin);
      const signedData = join(
        await sha256(encoder.encode(request.rpId)),
        new Uint8Array([present, 0, 0, 0, 0]),
      );
      const signature = await crypto.subtle.sign(
        { name: 'ECDSA', hash: 'SHA-256' },
        keys.privateKey,
        join(signedData, await sha256(data)),
      );
      return {
        ...shared,
        response: {
          clientDataJSON: isoBase64URL.fromBuffer(data),
          authenticatorData: isoBase64URL.fromBuffer(signedData),
          signature: isoBase64URL.fromBuffer(toDer(new Uint8Array(signature))),
        },
      };
    },
  };
}
