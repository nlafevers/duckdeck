/*
 * Codes for beta testers (D-064). A code is the same after a tester clears the browser's data, so
 * their answers still count as one player's. It says nothing about who they are.
 */

/** Without characters that look alike, such as 0 and O or 1 and I. */
const characters = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
const randomCharacters = 7;

/** The last character, which shows most typing mistakes (Luhn's method for 30 characters). */
function checkCharacter(text: string): string {
  const sum = Array.from(text)
    .reverse()
    .reduce((total, character, index) => {
      const value = characters.indexOf(character) * (index % 2 === 0 ? 2 : 1);
      return total + Math.floor(value / characters.length) + (value % characters.length);
    }, 0);
  return characters.charAt((characters.length - (sum % characters.length)) % characters.length);
}

function format(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** Makes a new code, such as "K7QF-2MXB". */
export function createTesterCode(): string {
  const text = [...crypto.getRandomValues(new Uint32Array(randomCharacters))]
    .map((value) => characters.charAt(value % characters.length))
    .join('');
  return format(text + checkCharacter(text));
}

/** The code that someone typed, in its usual form, or null when it cannot be one. */
export function readTesterCode(typed: string): string | null {
  const code = typed.toUpperCase().replace(/[\s-]/g, '');
  const isPossible =
    code.length === randomCharacters + 1 &&
    Array.from(code).every((character) => characters.includes(character)) &&
    checkCharacter(code.slice(0, -1)) === code.slice(-1);
  return isPossible ? format(code) : null;
}
