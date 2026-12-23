import type { DifficultyRecords } from '../content/schema';
import { difficultyParts, type Corrections, type DifficultyPart } from './difficulty';
import type { Estimate } from './estimate';

/*
 * How worked-out difficulties are kept in the content files and in packs (D-065): what to add to
 * the first guess of each part, by the keys from `partKeys`.
 */

/** Three decimals are far more exact than any estimate. */
const round = (value: number) => Math.round(value * 1000) / 1000 + 0;

function mapParts<T>(convert: (part: DifficultyPart) => T): Record<DifficultyPart, T> {
  return Object.fromEntries(difficultyParts.map((part) => [part, convert(part)])) as Record<
    DifficultyPart,
    T
  >;
}

/** In alphabetical order, so that a new version of the file shows only what changed. */
export function toRecords(corrections: Corrections): DifficultyRecords {
  return mapParts((part) =>
    Object.fromEntries(
      [...corrections[part]]
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([key, { value, variance }]) => [
          key,
          { value: round(value), variance: round(variance) },
        ]),
    ),
  );
}

/** Packs are built from the same file, so where they share a key, the values are the same. */
export function toCorrections(records: readonly DifficultyRecords[]): Corrections {
  return mapParts(
    (part) =>
      new Map<string, Estimate>(records.flatMap((difficulty) => Object.entries(difficulty[part]))),
  );
}
