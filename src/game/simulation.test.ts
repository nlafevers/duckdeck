import { describe, expect, it } from 'vitest';
import { makeDeck, makePlayableManifest } from '../content/fixtures';
import type { PackManifest, SpeciesGroup } from '../content/schema';
import { createAttempt, type Attempt } from './attempt';
import { chanceOfSuccess, skillIn } from './elo';
import { replayAttempts, type Progress } from './progress';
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

/** Forty photos of each species, with starting ratings from 700 to 1500 that are partly wrong. */
function makePool(random: Random): Pool {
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

function play(skillOf: (group: SpeciesGroup) => number, rounds: number, seed: number): Result {
  const random = seededRandom(seed);
  const { manifest, difficulty } = makePool(random);
  const deck = makeDeck(manifest);
  const attempts: Attempt[] = [];
  const expected: number[][] = [];
  const score: number[] = [];

  for (let round = 0; round < rounds; round++) {
    const now = Date.UTC(2026, 0, 1) + round * 6 * hour;
    const progress = replayAttempts(attempts, [manifest]);
    const questions = createRound(deck, { progress, now, random });
    expected.push(
      questions.map(({ card, taxon }) =>
        chanceOfSuccess(
          skillIn(progress.player, taxon.group),
          progress.cards.get(card.id)?.rating ?? card.rating,
        ),
      ),
    );
    let right = 0;
    for (const [index, question] of questions.entries()) {
      const { taxon, card, choices } = question;
      const chance = chanceOfSuccess(skillOf(taxon.group), difficulty.get(card.id) ?? 0);
      const wrong = choices.find(({ id }) => id !== taxon.id) ?? taxon;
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
