import { rateQuestion, type Limits, type SpeciesWay } from '../engine/difficulty';
import { typicalChanceAt } from '../engine/points';

/* The score of a survey (DESIGN.md §2.7, D-093): V times the average closeness of the species. */

/** What a player counts for one species: all birds, or drakes and hens apart. */
export const countKinds = ['birds', 'drakes', 'hens'] as const;
export type CountKind = (typeof countKinds)[number];
export type Counts = Partial<Record<CountKind, number>>;

export function addCounts(a: Counts, b: Counts): Counts {
  const kinds = countKinds.filter((kind) => a[kind] !== undefined || b[kind] !== undefined);
  return Object.fromEntries(kinds.map((kind) => [kind, (a[kind] ?? 0) + (b[kind] ?? 0)]));
}

export function sumCounts(counts: Counts): number {
  return countKinds.reduce((sum, kind) => sum + (counts[kind] ?? 0), 0);
}

/**
 * How close a reported number is to the right one, from 0 to 1. Too many birds are as wrong as too
 * few: 5 for 4 and 4 for 5 are both 80% right.
 */
export function closeness(seen: Counts, reported: Counts): number {
  const add = (pick: (...values: number[]) => number) =>
    countKinds.reduce((sum, kind) => sum + pick(seen[kind] ?? 0, reported[kind] ?? 0), 0);
  const most = add(Math.max);
  return most === 0 ? 0 : add(Math.min) / most;
}

/** What was there and what the player reported, for one species. */
export interface Comparison {
  seen: Counts;
  reported: Counts;
}

/**
 * In tenths. Every species counts the same, however many birds there were. One that was not there
 * counts too, with nothing right about it.
 */
export function scoreSurvey(species: readonly Comparison[], value: number): number {
  if (species.length === 0) return 0;
  const total = species.reduce((sum, { seen, reported }) => sum + closeness(seen, reported), 0);
  return Math.round((value * total * 10) / species.length) / 10;
}

/** What makes a survey harder. */
export interface SurveyDifficulty {
  way: SpeciesWay;
  limits: Limits;
}

/** Steps for keeping count in one's head, as in a hunt (D-090). */
const countingStep = 0.5;
/** The list is long, but only a few birds in it could be mistaken for the one in a photo. */
const listChoices = 4;
const sexChoices = 2;

/**
 * The points for one photo. Like the points in the other modes, they are 1 divided by the chance
 * that the typical player gets the average bird right (D-040). When drakes and hens count apart,
 * both the species and the sex must be right.
 */
export function pointsPerPhoto({ way, limits }: SurveyDifficulty, asksSex: boolean): number {
  const isTyped = way === 'typed' || way === 'typed-with-suggestions';
  const name = rateQuestion({ subject: 'species', way, limits }).value + countingStep;
  const chance = typicalChanceAt(name, isTyped ? 0 : listChoices);
  if (!asksSex) return 1 / chance;
  const sex = rateQuestion({ subject: 'sex', way: 'both', limits }).value;
  return 1 / (chance * typicalChanceAt(sex, sexChoices));
}

/** The points for a report without a mistake: V. */
export function perfectReport(
  photos: readonly { asksSex: boolean }[],
  difficulty: SurveyDifficulty,
): number {
  const total = photos.reduce((sum, { asksSex }) => sum + pointsPerPhoto(difficulty, asksSex), 0);
  return Math.round(total * 10) / 10;
}
