import { describe, expect, it } from 'vitest';
import { makeAttempt, makePlayableManifest } from '../content/fixtures';
import { attemptSchema } from './attempt';
import { startingRating } from './elo';
import { replayAttempts } from './progress';

const manifest = makePlayableManifest();
const [card] = manifest.cards;
if (!card) throw new Error('The fixture has no cards');

const known = {
  card: card.id,
  taxon: 'mallard',
  choices: ['mallard', 'redhead', 'bufflehead', 'coot'],
  answer: 'mallard',
};

describe('replayAttempts', () => {
  it('counts answers that were saved in the first format', () => {
    const latest = makeAttempt(known);
    expect(latest).toMatchObject({ type: 'species', traits: {}, format: 'choice' });
    const newFields = ['type', 'difficulty', 'traits', 'answerTraits', 'format', 'timeLimitMs'];
    const shared = Object.entries(latest).filter(([field]) => !newFields.includes(field));
    const first = attemptSchema.parse({
      ...Object.fromEntries(shared),
      formatVersion: 1,
      level: 1,
    });
    const progress = replayAttempts([first], [manifest]);
    expect(progress).toEqual(replayAttempts([makeAttempt(known)], [manifest]));
    expect(progress.player.overall.rating).toBeGreaterThan(startingRating);
  });

  it('raises the rating more for harder questions', () => {
    const rating = (overrides: Parameters<typeof makeAttempt>[0]) =>
      replayAttempts([makeAttempt({ ...known, ...overrides })], [manifest]).player.overall.rating;
    const typed = { format: 'typed' as const, choices: [] };
    expect(rating(typed)).toBeGreaterThan(rating({}));
    expect(rating({ ...typed, timeLimitMs: 30_000 })).toBeGreaterThan(rating(typed));
    expect(rating({ type: 'species-sex' })).toBeGreaterThan(rating({}));
    expect(rating({ type: 'full' })).toBeGreaterThan(rating({ type: 'species-sex' }));
  });

  it('measures form by how recent answers compare with what was expected', () => {
    const formAfter = (...results: boolean[]) =>
      replayAttempts(
        results.map((correct) => makeAttempt({ ...known, correct })),
        [manifest],
      ).form;
    expect(formAfter()).toBe(0);
    expect(formAfter(true, true, true)).toBeGreaterThan(0);
    expect(formAfter(true, false, false)).toBeLessThan(0);
    // One answer does not say much.
    expect(Math.abs(formAfter(false))).toBeLessThan(0.1);
    // Old misses no longer count.
    const misses = Array.from({ length: 10 }, () => false);
    const recent = Array.from({ length: 30 }, () => true);
    expect(formAfter(...misses, ...recent)).toBeGreaterThan(0);
  });

  it('leaves the ratings alone when a card is no longer in a pack', () => {
    const { player, recentPhotos } = replayAttempts([makeAttempt({ card: 'gone' })], [manifest]);
    expect(player.overall.rating).toBe(startingRating);
    expect(recentPhotos.size).toBe(0);
  });
});
