import { describe, expect, it } from 'vitest';
import { makeDeck, makePlayableManifest } from '../content/fixtures';
import type { PackManifest, SpeciesGroup } from '../content/schema';
import { createAttempt, type Attempt } from './attempt';
import { chanceOfSuccess, ratingIn } from './elo';
import { replayAttempts, type Progress } from './progress';
import type { Question } from './question';
import { seededRandom, type Random } from './random';
import { createRound } from './round';

/*
 * Synthetic players whose real rating is known play many rounds. The game sees only their answers,
 * as it does with real players.
 */

const hour = 60 * 60 * 1000;

interface Pool {
  manifest: PackManifest;
  /** How much harder each card really is than its starting ratings say. */
  errors: Map<string, number>;
}

/** Forty photos of each species, with starting ratings from 800 to 1300 that are partly wrong. */
function makePool(random: Random): Pool {
  const small = makePlayableManifest();
  const errors = new Map<string, number>();
  const photos = small.taxa.flatMap((taxon, group) =>
    Array.from({ length: 40 }, (_, index) => {
      const [template] = small.photos;
      if (!template) throw new Error('The fixture has no photos');
      const id = `photo-${String(group)}-${String(index)}`;
      return { ...template, id, taxon: taxon.id };
    }),
  );
  const cards = photos.map(({ id }) => {
    const species = Math.round(800 + random() * 500);
    const rateTrait = () => Math.round(species + (random() - 0.5) * 100);
    errors.set(id, (random() - 0.5) * 200);
    const ratings = { species, sex: rateTrait(), age: rateTrait(), eclipse: rateTrait() };
    return { id, photo: id, crop: null, ratings };
  });
  return { manifest: { ...small, photos, cards }, errors };
}

interface Round {
  /** The player's rating when the round began. */
  rating: number;
  questions: Question[];
  /** The share of right answers. */
  score: number;
}

interface Result {
  progress: Progress;
  rounds: Round[];
}

function play(ratingOf: (group: SpeciesGroup) => number, count: number, seed: number): Result {
  const random = seededRandom(seed);
  const { manifest, errors } = makePool(random);
  const deck = makeDeck(manifest);
  const attempts: Attempt[] = [];
  const rounds: Round[] = [];

  for (let round = 0; round < count; round++) {
    const now = Date.UTC(2026, 0, 1) + round * 6 * hour;
    const progress = replayAttempts(attempts, [manifest]);
    const questions = createRound(deck, { progress, now, random });
    let right = 0;
    for (const [index, question] of questions.entries()) {
      const { taxon, card, traits } = question;
      const learned = progress.cards.get(card.id)?.rating ?? 0;
      const difficulty = question.difficulty - learned + (errors.get(card.id) ?? 0);
      const isRight = random() < chanceOfSuccess(ratingOf(taxon.group), difficulty);
      if (isRight) right += 1;
      attempts.push(
        createAttempt(
          { question, answer: isRight ? taxon : null, traits: isRight ? traits : {} },
          { round: crypto.randomUUID(), responseMs: 1000, answeredAt: new Date(now + index) },
        ),
      );
    }
    const { rating } = progress.player.overall;
    rounds.push({ rating, questions, score: right / questions.length });
  }
  return { progress: replayAttempts(attempts, [manifest]), rounds };
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

const seeds = [1, 2, 3, 4, 5];

describe.each([1000, 1200, 1400])('synthetic players with a real rating of %i', (real) => {
  const results = seeds.map((seed) => play(() => real, 40, seed));
  /** The rounds after the rating has settled. */
  const settled = results.flatMap(({ rounds }) => rounds.slice(-20));

  it('end up with a rating near it', () => {
    const ratings = results.map(({ progress }) => progress.player.overall.rating);
    expect(Math.abs(mean(ratings) - real)).toBeLessThan(75);
    for (const rating of ratings) expect(Math.abs(rating - real)).toBeLessThan(150);
  });

  it('get rounds that match their rating, with easier and harder questions', () => {
    const difficulties = settled.map(({ questions }) => questions.map((q) => q.difficulty));
    const gaps = settled.map(({ rating }, index) => mean(difficulties[index] ?? []) - rating);
    expect(Math.abs(mean(gaps))).toBeLessThan(40);
    const spreads = difficulties.map((round) => {
      const average = mean(round);
      return Math.sqrt(mean(round.map((difficulty) => (difficulty - average) ** 2)));
    });
    expect(mean(spreads)).toBeGreaterThan(70);
    expect(mean(spreads)).toBeLessThan(150);
  });

  it('get about four fifths of their questions right', () => {
    const score = mean(settled.map((round) => round.score));
    expect(score).toBeGreaterThan(0.72);
    expect(score).toBeLessThan(0.86);
  });
});

describe('a synthetic player who is weaker with divers', () => {
  it('gets a lower rating for divers than for every other group', () => {
    for (const seed of seeds) {
      const { player } = play((group) => (group === 'diver' ? 1000 : 1300), 40, seed).progress;
      const divers = ratingIn(player, 'diver');
      for (const group of ['dabbler', 'sea-duck', 'stiff-tail', 'rail'] as const) {
        expect(divers).toBeLessThan(ratingIn(player, group) - 75);
      }
    }
  });
});

describe('questions', () => {
  it('ask for more as players get better', () => {
    const shareFull = (real: number) => {
      const asked = play(() => real, 40, 1)
        .rounds.slice(-20)
        .flatMap(({ questions }) => questions);
      return asked.filter(({ type }) => type === 'full').length / asked.length;
    };
    expect(shareFull(1000)).toBeLessThan(0.15);
    expect(shareFull(1500)).toBeGreaterThan(0.4);
  });
});
