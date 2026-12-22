import { describe, expect, it } from 'vitest';
import { makeAttempt, makeAttemptV2, makePlayableManifest } from '../content/fixtures';
import type { PackManifest } from '../content/schema';
import { listKnownBirds } from '../engine/learning-round';
import { attemptSchema, toAnswer, type Attempt } from './attempt';
import { noAwards } from './journal';
import { buildReferenceDeck, measure } from './stats';

const manifest = makePlayableManifest();
const taxa = new Map(manifest.taxa.map((taxon) => [taxon.id, taxon]));
const options = { savedAwards: noAwards, level: null };
const [photo] = manifest.photos;
const card = manifest.cards.find((entry) => entry.photo === photo?.id)?.id ?? '';

function makeAttemptV1(overrides: Partial<Extract<Attempt, { formatVersion: 1 }>> = {}): Attempt {
  return {
    formatVersion: 1,
    id: crypto.randomUUID(),
    round: crypto.randomUUID(),
    mode: 'standard',
    level: 1,
    pack: 'test-pack',
    packVersion: '0.1.0',
    card,
    taxon: 'mallard',
    choices: ['mallard', 'redhead', 'bufflehead', 'ruddy-duck'],
    answer: 'mallard',
    correct: true,
    answeredAt: '2026-01-01T12:00:00.000Z',
    responseMs: 1000,
    ...overrides,
  };
}

function skillAfter(attempts: Attempt[], manifests: PackManifest[] = [manifest]): number {
  return measure(attempts, manifests, options).player.skill.overall.value;
}

describe('measure', () => {
  it('learns skill and memory from answers in every format', () => {
    const before = skillAfter([]);
    for (const attempt of [makeAttemptV1(), makeAttemptV2({ card }), makeAttempt({ card })]) {
      expect(attemptSchema.parse(attempt)).toEqual(attempt);
      const { player } = measure([attempt], [manifest], options);
      expect(player.skill.overall.value).toBeGreaterThan(before);
      expect(player.birds.has('mallard')).toBe(true);
      expect(player.photos.has(photo?.id ?? '')).toBe(true);
    }
    const missed = { card, answer: 'redhead', correct: false };
    expect(skillAfter([makeAttemptV1(missed)])).toBeLessThan(before);
    expect(skillAfter([makeAttemptV2(missed)])).toBeLessThan(before);
    expect(skillAfter([makeAttempt({ card, given: null })])).toBeLessThan(before);
  });

  it('starts from what the player says they know', () => {
    const skillOf = (level: 'beginner' | 'expert') =>
      measure([], [manifest], { ...options, level }).player.skill.overall.value;
    expect(skillOf('expert')).toBeGreaterThan(skillOf('beginner'));
  });

  it('keeps the points of earlier answers when a card gets harder', () => {
    const attempts = [makeAttempt({ card }), makeAttempt({ card })];
    const photos = manifest.photos.map((entry) => ({
      ...entry,
      tags: { ...entry.tags, distance: 'far', light: 'backlit', pose: 'flying' } as const,
    }));
    const harder = { ...manifest, photos };
    expect(measure(attempts, [manifest], options).points).toBe(2.6);
    expect(measure(attempts, [harder], options).points).toBe(2.6);
    // Skill does follow the difficulty.
    expect(skillAfter(attempts, [harder])).toBeGreaterThan(skillAfter(attempts));
  });
});

describe('toAnswer', () => {
  it('works out how earlier questions were asked from their choices', () => {
    const wayOf = (choices: string[]) =>
      toAnswer(makeAttemptV2({ choices }), taxa).parts[0]?.asked.way;
    expect(wayOf(['mallard', 'redhead', 'bufflehead', 'ruddy-duck'])).toBe('unlike');
    expect(wayOf(['mallard', 'wood-duck', 'bufflehead', 'ruddy-duck'])).toBe('same-group');
    expect(wayOf([...taxa.keys()])).toBe('look-alikes');
    expect(wayOf([])).toBe('typed-with-suggestions');
  });

  it('counts each part of an earlier answer that the player gave', () => {
    const full = { type: 'full', traits: { sex: 'drake', age: 'adult', eclipse: 'no' } } as const;
    const partly = makeAttemptV2({
      ...full,
      answerTraits: { sex: 'hen', age: 'adult' },
      correct: false,
      timeLimitMs: 40_000,
    });
    expect(toAnswer(partly, taxa).parts).toMatchObject([
      { asked: { subject: 'species', timed: true }, right: true },
      { asked: { subject: 'sex', way: 'both' }, given: 'hen', right: false },
      { asked: { subject: 'age' }, right: true },
    ]);
    const gaveUp = makeAttemptV2({ ...full, answer: null, correct: false });
    expect(toAnswer(gaveUp, taxa).parts).toMatchObject([{ given: null, right: false }]);
  });
});

describe('the birds that a player knows', () => {
  const deck = buildReferenceDeck([manifest]);
  const day = 24 * 60 * 60 * 1000;
  const start = Date.parse('2026-01-01T12:00:00.000Z');
  const attempts = [0, 1, 3, 6].map((days) =>
    makeAttempt({ card, answeredAt: new Date(start + days * day).toISOString() }),
  );
  const { player } = measure(attempts, [manifest], options);
  const statesAfter = (days: number) =>
    listKnownBirds(deck, player, start + days * day).map(({ taxon, state }) => [taxon.id, state]);

  it('are sharp after practice, and get rusty when it is due for review', () => {
    expect(statesAfter(6)).toEqual([['mallard', 'sharp']]);
    expect(statesAfter(200)).toEqual([['mallard', 'rusty']]);
  });

  it('leave out birds that the player has never met, or does not know yet', () => {
    const missed = measure([makeAttempt({ card, given: null })], [manifest], options);
    expect(listKnownBirds(deck, missed.player, start)).toEqual([]);
  });
});
