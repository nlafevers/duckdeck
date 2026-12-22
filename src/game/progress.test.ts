import { describe, expect, it } from 'vitest';
import { makeAttempt, makePlayableManifest } from '../content/fixtures';
import { attemptSchema } from './attempt';
import { startingSkill } from './elo';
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
    const { format, timeLimitMs, ...shared } = makeAttempt(known);
    expect([format, timeLimitMs]).toEqual(['choice', null]);
    const first = attemptSchema.parse({ ...shared, formatVersion: 1 });
    const progress = replayAttempts([first], [manifest]);
    expect(progress).toEqual(replayAttempts([makeAttempt(known)], [manifest]));
    expect(progress.player.overall.rating).toBeGreaterThan(startingSkill);
  });

  it('raises skill more for typed answers, and most against the clock', () => {
    const skill = (overrides: Parameters<typeof makeAttempt>[0]) =>
      replayAttempts([makeAttempt({ ...known, ...overrides })], [manifest]).player.overall.rating;
    const typed = { format: 'typed' as const, choices: [] };
    expect(skill(typed)).toBeGreaterThan(skill({}));
    expect(skill({ ...typed, timeLimitMs: 30_000 })).toBeGreaterThan(skill(typed));
  });

  it('keeps a level unlocked when its cards are no longer in a pack', () => {
    const gone = makeAttempt({ card: 'gone', level: 3 });
    const { player, standing } = replayAttempts([gone], [manifest]);
    expect(standing.unlocked).toBe(3);
    expect(player.overall.rating).toBe(startingSkill);
  });
});
