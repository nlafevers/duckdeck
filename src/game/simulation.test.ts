import { describe, expect, it } from 'vitest';
import { makeDeck, makePlayableManifest } from '../content/fixtures';
import type { PackManifest, PhotoTags, SpeciesGroup } from '../content/schema';
import { createAttempt, type Attempt } from './attempt';
import { chanceOfSuccess, skillIn } from './elo';
import type { Level } from './level';
import { replayAttempts, type Progress } from './progress';
import { formatDifficulty } from './question';
import { seededRandom, type Random } from './random';
import { createRound } from './round';
import { targetBand } from './selection';

/*
 * Synthetic players whose real skill is known play many rounds. The game sees only their answers,
 * as it does with real players.
 */

const hour = 60 * 60 * 1000;

interface Pool {
  manifest: PackManifest;
  /** The real difficulty of each card, which differs from its starting rating. */
  difficulty: Map<string, number>;
}

/** Tags that put harder cards at higher levels. */
function tagsFor(rating: number): Partial<PhotoTags> {
  if (rating < 950) return {};
  if (rating < 1100) return { sex: 'female' };
  if (rating < 1250) return { pose: 'flying' };
  if (rating < 1400) return { distance: 'far' };
  return { age: 'juvenile' };
}

/** Forty photos of each species, with starting ratings from 700 to 1500 that are partly wrong. */
function makePool(random: Random, hasLevels: boolean): Pool {
  const small = makePlayableManifest();
  const difficulty = new Map<string, number>();
  const photos = small.taxa.flatMap((taxon, group) =>
    Array.from({ length: 40 }, (_, index) => {
      const [template] = small.photos;
      if (!template) throw new Error('The fixture has no photos');
      const id = `photo-${String(group)}-${String(index)}`;
      return { ...template, id, taxon: taxon.id };
    }),
  );
  const cards = photos.map((photo) => {
    const rating = Math.round(700 + random() * 800);
    difficulty.set(photo.id, rating + (random() - 0.5) * 200);
    if (hasLevels) photo.tags = { ...photo.tags, ...tagsFor(rating) };
    return { id: photo.id, photo: photo.id, crop: null, rating };
  });
  return { manifest: { ...small, photos, cards }, difficulty };
}

interface Result {
  progress: Progress;
  /** The chance of success that the game expected for each card, round by round. */
  expected: number[][];
  score: number[];
}

/** Plays rounds at Level 1, or at the highest level unlocked so far. */
function play(
  skillOf: (group: SpeciesGroup) => number,
  rounds: number,
  seed: number,
  climbs = false,
): Result {
  const random = seededRandom(seed);
  const { manifest, difficulty } = makePool(random, climbs);
  const deck = makeDeck(manifest);
  const attempts: Attempt[] = [];
  const expected: number[][] = [];
  const score: number[] = [];

  for (let round = 0; round < rounds; round++) {
    const now = Date.UTC(2026, 0, 1) + round * 6 * hour;
    const progress = replayAttempts(attempts, [manifest]);
    const level: Level = climbs ? progress.standing.unlocked : 1;
    const questions = createRound(deck, { level, progress, now, random });
    expected.push(
      questions.map((question) => {
        const { card, taxon } = question;
        const rating = progress.cards.get(card.id)?.rating ?? card.rating;
        return chanceOfSuccess(
          skillIn(progress.player, taxon.group),
          rating + formatDifficulty(question),
        );
      }),
    );
    let right = 0;
    for (const [index, question] of questions.entries()) {
      const { taxon, card, choices } = question;
      const chance = chanceOfSuccess(
        skillOf(taxon.group),
        (difficulty.get(card.id) ?? 0) + formatDifficulty(question),
      );
      const wrong = choices.find(({ id }) => id !== taxon.id) ?? null;
      const answer = random() < chance ? taxon : wrong;
      if (answer === taxon) right += 1;
      attempts.push(
        createAttempt(
          { question, answer },
          { round: crypto.randomUUID(), responseMs: 1000, answeredAt: new Date(now + index) },
        ),
      );
    }
    score.push(right / questions.length);
  }
  return { progress: replayAttempts(attempts, [manifest]), expected, score };
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

const seeds = [1, 2, 3, 4, 5];

describe.each([1000, 1200, 1400])('synthetic players of skill %i', (skill) => {
  const results = seeds.map((seed) => play(() => skill, 40, seed));

  it('end up with a rating near their real skill', () => {
    const ratings = results.map(({ progress }) => progress.player.overall.rating);
    expect(Math.abs(mean(ratings) - skill)).toBeLessThan(75);
    for (const rating of ratings) expect(Math.abs(rating - skill)).toBeLessThan(150);
  });

  it('mostly get cards in the target band once their rating has settled', () => {
    const settled = results.flatMap(({ expected }) => expected.slice(-20).flat());
    const inBand = settled.filter((chance) => chance >= targetBand.from && chance <= targetBand.to);
    expect(inBand.length / settled.length).toBeGreaterThan(0.5);
  });

  it('get about three quarters of their cards right', () => {
    const score = mean(results.flatMap((result) => result.score.slice(-20)));
    expect(score).toBeGreaterThan(0.68);
    expect(score).toBeLessThan(0.85);
  });
});

describe('a synthetic player who is weaker with divers', () => {
  it('gets a lower rating for divers than for every other group', () => {
    for (const seed of seeds) {
      const { player } = play((group) => (group === 'diver' ? 1000 : 1300), 40, seed).progress;
      const divers = skillIn(player, 'diver');
      for (const group of ['dabbler', 'sea-duck', 'stiff-tail', 'rail'] as const) {
        expect(divers).toBeLessThan(skillIn(player, group) - 75);
      }
    }
  });
});

describe('synthetic players who move up a level whenever they can', () => {
  const reached = (skill: number) =>
    seeds.map((seed) => play(() => skill, 60, seed, true).progress.standing.unlocked);

  it('reach the levels that suit their skill', () => {
    for (const level of reached(1000)) expect(level).toBeLessThanOrEqual(2);
    for (const level of reached(1350)) expect([3, 4]).toContain(level);
    for (const level of reached(1900)) expect(level).toBe(5);
  }, 30_000);
});
