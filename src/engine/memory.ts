import type { Estimate } from './estimate';

/*
 * What a player remembers of a bird, or of a photo, on top of their skill (DESIGN.md §4.3, D-038).
 * Practice adds memory, and it fades by half after a time that grows with successful review.
 */

const day = 24 * 60 * 60 * 1000;

/** How many steps practice can add. */
const fullStrength = 4;
/** Each time, practice adds this share of what is missing. */
const practiceShare = 0.5;

/** Half-lives, in days. */
const firstHalfLife = 2;
const shortestHalfLife = 1;
const longestHalfLife = 400;
/** After a miss, the half-life shrinks to this share. */
const missShare = 0.6;
/** Remembering after half has faded doubles the half-life. Before anything has faded adds nothing. */
const growth = 2;

/** Before the first practice, a player may know a bird better or worse than their skill says. */
const firstVariance = 1;
/** Memory never gets more certain than this, because each practice changes it. */
const leastVariance = 0.25;

/** The lowest value, so that a run of misses does not hide later progress. */
const lowestStrength = -2;

export interface Memory {
  /** In steps, right after the last practice. */
  strength: Estimate;
  /** How many days it takes until half of the strength has faded. */
  halfLife: number;
  /** When the last practice was, in milliseconds since 1970. */
  practicedAt: number;
}

/** The share of the strength that is left. */
export function shareLeft({ halfLife, practicedAt }: Memory, now: number): number {
  return 2 ** (-Math.max(0, now - practicedAt) / day / halfLife);
}

/**
 * What is left of a memory. Without one, nothing is known yet. Some people forget much more slowly
 * than others, so the part that should have faded by now is uncertain.
 */
export function recall(memory: Memory | undefined, now: number): Estimate {
  if (!memory) return { value: 0, variance: firstVariance };
  const { value, variance } = memory.strength;
  const left = value * shareLeft(memory, now);
  return { value: left, variance: variance + (value - left) ** 2 };
}

/**
 * The memory of a photo that was only shown for comparison. The player has seen it, but nothing
 * says how much of it they remember, so it counts for nothing until they are asked about it.
 */
export function glimpse(now: number): Memory {
  return { strength: recall(undefined, now), halfLife: firstHalfLife, practicedAt: now };
}

/**
 * The memory after the player saw the bird or photo and its name.
 *
 * @param recalled What was left of it just before, corrected by the player's answer.
 */
export function practice(
  memory: Memory | undefined,
  recalled: Estimate,
  remembered: boolean,
  now: number,
): Memory {
  const before = Math.min(fullStrength, Math.max(lowestStrength, recalled.value));
  const strength = {
    value: before + practiceShare * (fullStrength - before),
    // Practice also closes part of the distance between what was assumed and what is true.
    variance: Math.max(leastVariance, (1 - practiceShare) ** 2 * recalled.variance),
  };
  if (!memory) return { strength, halfLife: firstHalfLife, practicedAt: now };

  const change = remembered ? 1 + growth * (1 - shareLeft(memory, now)) : missShare;
  const halfLife = Math.min(longestHalfLife, Math.max(shortestHalfLife, memory.halfLife * change));
  return { strength, halfLife, practicedAt: now };
}
