/*
 * The code that brings a player back into their account when they have lost their passkey (D-096).
 * It is as good as a key, so it is long enough that nobody can guess one.
 */

/** Without characters that look alike, such as 0 and O or 1 and I. 32 of them, so 5 bits each. */
const characters = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const groupLength = 4;
const groups = 5;

function format(code: string): string {
  return (code.match(new RegExp(`.{${String(groupLength)}}`, 'g')) ?? []).join('-');
}

/** Makes a new code, such as "K7QF-2MXB-9RTC-LW4H-ZP3N". */
export function createRecoveryCode(): string {
  const values = crypto.getRandomValues(new Uint8Array(groupLength * groups));
  return format([...values].map((value) => characters.charAt(value % characters.length)).join(''));
}

/** The code that someone typed, in its usual form, or null when it cannot be one. */
export function readRecoveryCode(typed: string): string | null {
  const code = typed.toUpperCase().replace(/[\s-]/g, '');
  const isPossible =
    code.length === groupLength * groups &&
    Array.from(code).every((character) => characters.includes(character));
  return isPossible ? format(code) : null;
}
