function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Long enough that nobody can guess one. */
export function createSessionToken(): string {
  return toHex(crypto.getRandomValues(new Uint8Array(32)));
}

/**
 * What the database keeps instead of a session or a recovery code. A fast hash is enough, because
 * both are random and long, unlike passwords.
 */
export async function hash(data: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data));
  return toHex(new Uint8Array(digest));
}
