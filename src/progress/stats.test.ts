import { describe, expect, it } from 'vitest';
import {
  makeAttempt,
  makeAttemptV2,
  makeAttemptV3,
  makeAttemptV5,
  makeAttemptV6,
  makePlayableManifest,
} from '../content/fixtures';
import type { PackManifest } from '../content/schema';
import { attemptSchema, toAnswer, type Attempt } from '../game/attempt';
import { noAwards } from './journal';
import { buildReferenceDeck, listBirdStates, measure } from './stats';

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
    for (const attempt of [
      makeAttemptV1(),
      makeAttemptV2({ card }),
      makeAttemptV3({ card }),
      makeAttemptV5({ card }),
      makeAttemptV6({ card }),
      makeAttempt({ card }),
    ]) {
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
    expect(measure(attempts, [manifest], options).modes.learning.points).toBe(2.6);
    expect(measure(attempts, [harder], options).modes.learning.points).toBe(2.6);
    // Skill does follow the difficulty.
    expect(skillAfter(attempts, [harder])).toBeGreaterThan(skillAfter(attempts));
  });
});

describe('answers from ID Challenge Mode', () => {
  const challenge = { card, mode: 'id-challenge', birdSet: 'scaup' } as const;

  it('leave skill and the field journal alone, and have a total of their own', () => {
    const before = [makeAttempt({ card })];
    const attempts = [
      ...before,
      makeAttempt({ ...challenge, given: 'redhead' }),
      makeAttempt(challenge),
    ];
    const stats = measure(attempts, [manifest], options);
    const without = measure(before, [manifest], options);
    expect(stats.player.skill).toEqual(without.player.skill);
    expect(stats.player.birds).toEqual(without.player.birds);
    expect(stats.modes.learning).toEqual(without.modes.learning);
    expect(stats.awards).toEqual(without.awards);
    expect(stats.modes['id-challenge'].points).toBe(1.3);
    expect(stats.modes['id-challenge'].records.get('mallard')?.streak).toBe(1);
  });

  it('make a missed bird rusty, until the player reviews it in learning mode', () => {
    const deck = buildReferenceDeck([manifest]);
    const now = Date.parse('2026-01-01T13:00:00.000Z');
    const statesAfter = (attempts: Attempt[]) =>
      listBirdStates(deck, measure(attempts, [manifest], options), now).map(
        ({ taxon, state }) => `${taxon.id} ${state}`,
      );
    const missed = makeAttempt({ ...challenge, given: 'redhead' });
    const review = makeAttempt({ card, answeredAt: '2026-01-01T12:30:00.000Z' });
    expect(statesAfter([missed])).toEqual(['mallard rusty']);
    expect(statesAfter([missed, review])).toEqual(['mallard sharp']);
  });
});

describe('toAnswer', () => {
  it('reads the time limit, the mode, and the photo shown for comparison', () => {
    const read = (attempt: Attempt) => {
      const { parts, mode, comparedWith } = toAnswer(attempt, taxa);
      return [parts[0]?.asked.limits, mode, comparedWith];
    };
    expect(read(makeAttempt())).toEqual([undefined, 'learning', null]);
    expect(read(makeAttempt({ answerLimitMs: 20_000 }))).toEqual([
      { answerMs: 20_000, photoMs: null },
      'learning',
      null,
    ]);
    expect(
      read(makeAttempt({ mode: 'id-challenge', photoLimitMs: 2_000, comparedWith: 'photo-2' })),
    ).toEqual([{ answerMs: null, photoMs: 2_000 }, 'challenge', 'photo-2']);
  });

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
      { asked: { subject: 'species', limits: { answerMs: 40_000, photoMs: null } }, right: true },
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
  const stats = measure(attempts, [manifest], options);
  const statesAfter = (days: number) =>
    listBirdStates(deck, stats, start + days * day).map(({ taxon, state }) => [taxon.id, state]);

  it('are sharp after practice, and get rusty when it is due for review', () => {
    expect(statesAfter(6)).toEqual([['mallard', 'sharp']]);
    expect(statesAfter(200)).toEqual([['mallard', 'rusty']]);
  });

  it('leave out birds that the player has never met, or does not know yet', () => {
    for (const given of [null, 'redhead']) {
      const missed = measure([makeAttempt({ card, given })], [manifest], options);
      expect(listBirdStates(deck, missed, start)).toEqual([]);
    }
  });
});
