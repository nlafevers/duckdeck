import { appVersion } from '../app-version';
import { engineVersion } from '../engine/version';
import {
  scoreOf,
  tally,
  type Hunt,
  type HuntedCard,
  type HuntEnd,
  type HuntSettings,
} from './hunt';
import type { HuntTally } from './hunt-score';
import { sumPoints } from './question';

/*
 * One hunt, as kept on the device next to the answers. The answers say what the player did with
 * each bird. This says how the hunt was set up and what it earned (D-037, D-042).
 */
export interface SavedHunt extends HuntTally, Omit<HuntSettings, 'bags'> {
  formatVersion: 1;
  /** The answers of the hunt have this ID as their round. */
  id: string;
  /** The same random ID as in the answers. */
  player: string;
  /** The place whose limits counted, and the season of the stored ones, if there were any. */
  region: string;
  season: string | null;
  /** The IDs of the bags that the player wanted to fill. */
  bags: readonly string[];
  /** How many birds would have made a full bag. */
  limit: number;
  /** The points for a perfect hunt. */
  value: number;
  /** How many birds came by. */
  shown: number;
  /** What the hunt earned. It never changes afterward, even when the rules do. */
  score: number;
  /** Null when the app closed before the end. Such a hunt counts as far as it went. */
  end: HuntEnd | null;
  startedAt: string;
  /** When the last bird came by, or when the hunt ended. */
  updatedAt: string;
  appVersion: string;
  engineVersion: number;
}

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
