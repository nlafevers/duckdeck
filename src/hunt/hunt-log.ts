import { z } from 'zod';
import { appVersion } from '../app-version';
import { idSchema } from '../content/schema';
import { engineVersion } from '../engine/version';
import {
  badShotCosts,
  decisionTimes,
  huntEnds,
  huntLengths,
  huntNamings,
  photoTimes,
  scoreOf,
  tally,
  type Hunt,
  type HuntedCard,
  type HuntEnd,
} from './hunt';
import { sumPoints } from '../game/question';

/*
 * One hunt, as kept on the device next to the answers. The answers say what the player did with
 * each bird. This says how the hunt was set up and what it earned (D-037, D-042).
 */
export const savedHuntSchema = z.strictObject({
  formatVersion: z.literal(1),
  /** The answers of the hunt have this ID as their round. */
  id: z.uuid(),
  /** The same random ID as in the answers. */
  player: z.uuid(),
  /** The place whose limits counted. */
  region: idSchema,
  /**
   * The season of the stored limits that counted. Null when the place has none, and when the player
   * changed them. Before D-116, it was also there for limits that the player had changed.
   */
  season: z.string().nullable(),
  /** The IDs of the bags that the player wanted to fill. */
  bags: z.array(idSchema).readonly(),
  length: z.literal(huntLengths),
  photoTime: z.literal(photoTimes),
  decisionTime: z.literal(decisionTimes),
  showBag: z.boolean(),
  naming: z.enum(huntNamings),
  strictNaming: z.boolean(),
  strict: z.boolean(),
  badShotCost: z.literal(badShotCosts),
  /** How many birds would have made a full bag. */
  limit: z.int().nonnegative(),
  /** The points for a perfect hunt. */
  value: z.number(),
  /** How many birds came by. */
  shown: z.int().nonnegative(),
  /** What the hunter did with them (see `HuntTally`). */
  legal: z.int().nonnegative(),
  taken: z.int().nonnegative(),
  misnamed: z.int().nonnegative(),
  badShots: z.int().nonnegative(),
  /** What the hunt earned. It never changes afterward, even when the rules do. */
  score: z.number(),
  /** Null when the app closed before the end. Such a hunt counts as far as it went. */
  end: z.enum(huntEnds).nullable(),
  startedAt: z.iso.datetime(),
  /** When the last bird came by, or when the hunt ended. */
  updatedAt: z.iso.datetime(),
  appVersion: z.string(),
  engineVersion: z.int().positive(),
});
export type SavedHunt = z.infer<typeof savedHuntSchema>;

interface HuntContext {
  player: string;
  season: string | null;
  startedAt: Date;
  updatedAt: Date;
}

export function createSavedHunt(
  hunt: Hunt,
  past: readonly HuntedCard[],
  end: HuntEnd | null,
  { player, season, startedAt, updatedAt }: HuntContext,
): SavedHunt {
  const { id, region, settings, limit, value } = hunt;
  return {
    formatVersion: 1,
    id,
    player,
    region,
    season,
    ...settings,
    limit,
    value,
    shown: past.length,
    ...tally(past, settings),
    score: scoreOf(hunt, past),
    end,
    startedAt: startedAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
    appVersion,
    engineVersion,
  };
}

/** The scores of hunts or surveys together. Bad hunts lower it, also below zero (D-090). */
export function totalScore(scored: readonly { score: number }[]): number {
  return sumPoints(scored.map(({ score }) => ({ points: score })));
}
