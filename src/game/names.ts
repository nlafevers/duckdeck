import type { Taxon } from '../content/schema';

/* Judges typed names by the bird the player meant (DESIGN.md §2.3, D-044). */

type Named = Pick<Taxon, 'id' | 'commonName' | 'otherNames'>;

/** Lowercase words of letters and digits, so that "green winged" is part of "Green-winged Teal". */
function toWords(text: string): string[] {
  return text
    .toLowerCase()
    .replaceAll(/['’]/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** Without spaces, so that "canvas back" is the same as "Canvasback". */
function squash(text: string): string {
  return toWords(text).join('');
}

function namesOf({ commonName, otherNames }: Named): string[] {
  return [commonName, ...otherNames];
}

export type NameMatch<T extends Named = Taxon> =
  | {
      kind: 'one';
      taxon: T;
      /** Why the app shows the standard name, or null when the player typed all or part of it. */
      note: 'other-name' | 'spelling' | null;
    }
  /** The app asks which of these birds the player meant. */
  | { kind: 'several'; taxa: T[] }
  /** So many birds fit that the player has to type more. */
  | { kind: 'vague' }
  | { kind: 'none' };

/** With more birds than this, asking which one was meant would be a new question. */
const mostToAsk = 6;

/** Words that players may add to any name. */
const extraWords = ['duck', 'ducks', 'drake', 'hen'];

function toMatch<T extends Named>(taxa: readonly T[], note: 'other-name' | 'spelling' | null) {
  const [first] = taxa;
  if (!first) return null;
  if (taxa.length === 1) return { kind: 'one', taxon: first, note } as const;
  if (taxa.length > mostToAsk) return { kind: 'vague' } as const;
  const sorted = [...taxa].sort((a, b) => a.commonName.localeCompare(b.commonName));
  return { kind: 'several', taxa: sorted } as const;
}

/** Finds birds by a name without spelling mistakes: a whole name, or whole words of one. */
function findExact<T extends Named>(taxa: readonly T[], words: readonly string[]) {
  const typed = words.join('');
  const isTyped = (name: string) => squash(name) === typed;
  const hasWords = (name: string) => {
    const own = toWords(name);
    return words.every((word) => own.includes(word));
  };
  const find = (matches: (name: string) => boolean) => {
    const standard = taxa.filter(({ commonName }) => matches(commonName));
    const other = taxa.filter(
      (taxon) => !standard.includes(taxon) && taxon.otherNames.some(matches),
    );
    return toMatch([...standard, ...other], standard.length > 0 ? null : 'other-name');
  };
  return find(isTyped) ?? find(hasWords);
}

/** How many mistakes a name of this length may have and still be recognizable. */
function mistakesAllowed(length: number): number {
  if (length < 4) return 0;
  return length < 8 ? 1 : 2;
}

/** A name, and every run of whole words in it, such as "pintail" in "Northern Pintail". */
function partsOf(name: string): string[] {
  const words = toWords(name);
  return words
    .flatMap((_, start) =>
      words.slice(start).map((__, index) => words.slice(start, start + index + 1).join('')),
    )
    .filter((part) => !extraWords.includes(part));
}

/**
 * Finds the birds whose names are closest to a misspelled one. With as many mistakes, a whole name
 * beats part of one: "malard" is a Mallard, not the "Black Mallard" that some hunters shoot.
 */
function findMisspelled<T extends Named>(taxa: readonly T[], typed: string) {
  const fewestIn = (names: readonly string[]) =>
    Math.min(...names.map((name) => countMistakes(typed, name)));
  const ranked = taxa.map((taxon) => {
    const names = namesOf(taxon);
    const mistakes = fewestIn(names.flatMap((name) => [squash(name), ...partsOf(name)]));
    const isWhole = fewestIn(names.map(squash)) === mistakes;
    return { taxon, mistakes, rank: mistakes * 2 + (isWhole ? 0 : 1) };
  });
  const allowed = ranked.filter(({ mistakes }) => mistakes <= mistakesAllowed(typed.length));
  const best = Math.min(...allowed.map(({ rank }) => rank));
  const closest = allowed.filter(({ rank }) => rank === best).map(({ taxon }) => taxon);
  return toMatch(closest, 'spelling');
}

/** Letters to add, drop, change, or swap with the next one, to turn one word into another. */
function countMistakes(from: string, to: string): number {
  let beforeLast: number[] = [];
  let last = Array.from({ length: to.length + 1 }, (_, index) => index);
  for (let row = 1; row <= from.length; row++) {
    const current = [row];
    for (let column = 1; column <= to.length; column++) {
      const isSame = from[row - 1] === to[column - 1];
      const isSwapped =
        row > 1 &&
        column > 1 &&
        from[row - 1] === to[column - 2] &&
        from[row - 2] === to[column - 1];
      current.push(
        Math.min(
          (last[column] ?? 0) + 1,
          (current[column - 1] ?? 0) + 1,
          (last[column - 1] ?? 0) + (isSame ? 0 : 1),
          isSwapped ? (beforeLast[column - 2] ?? 0) + 1 : Infinity,
        ),
      );
    }
    beforeLast = last;
    last = current;
  }
  return last[to.length] ?? 0;
}

/** Which bird the player meant. `taxa` is every bird in the collection, not only the likely ones. */
export function matchName<T extends Named>(taxa: readonly T[], text: string): NameMatch<T> {
  const words = toWords(text);
  if (words.length === 0) return { kind: 'none' };
  const plain = words.filter((word) => !extraWords.includes(word));
  const singular = plain.map((word) => word.replace(/(?<=...)s$/, ''));
  return (
    findExact(taxa, words) ??
    (plain.length > 0 ? (findExact(taxa, plain) ?? findExact(taxa, singular)) : null) ??
    findMisspelled(taxa, words.join('')) ??
    findMisspelled(taxa, singular.join('')) ?? { kind: 'none' }
  );
}

/** Fewer letters than this are not worth a suggestion. */
const minimumLetters = 2;

/**
 * The bird to suggest: only once the letters so far fit a single bird in the collection. They can
 * start any word of a standard name, and have to start another name.
 */
export function suggestName<T extends Named>(taxa: readonly T[], text: string): T | null {
  const typed = toWords(text);
  const letters = typed.join('');
  if (letters.length < minimumLetters) return null;
  const [only, ...others] = taxa.filter(({ commonName, otherNames }) => {
    const words = toWords(commonName);
    return (
      squash(commonName).startsWith(letters) ||
      typed.every((start) => words.some((word) => word.startsWith(start))) ||
      otherNames.some((name) => squash(name).startsWith(letters))
    );
  });
  return only && others.length === 0 ? only : null;
}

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
