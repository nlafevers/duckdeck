import type { Taxon } from '../content/schema';

/** Letters and digits only, so that "green winged" finds "Green-winged Teal". */
function toWords(text: string): string[] {
  return text
    .toLowerCase()
    .replaceAll(/['’]/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** One letter matches too many species to be useful. */
const minimumLetters = 2;

/** The species whose name has a word starting with each word typed, in alphabetical order. */
export function findNames(names: readonly Taxon[], text: string): Taxon[] {
  const typed = toWords(text);
  if (typed.join('').length < minimumLetters) return [];
  return names
    .filter(({ commonName }) => {
      const words = toWords(commonName);
      return typed.every((start) => words.some((word) => word.startsWith(start)));
    })
    .sort((a, b) => a.commonName.localeCompare(b.commonName));
}
