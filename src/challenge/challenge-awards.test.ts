import { describe, expect, it } from 'vitest';
import { makeAttempt, makePlayableManifest } from '../content/fixtures';
import type { LookAlikeGroup, PhotoTags } from '../content/schema';
import type { Attempt } from '../game/attempt';
import { listSpecialStreaks, measureGroups } from './challenge-awards';

const scaup: LookAlikeGroup = { id: 'scaup', name: 'Scaup', taxa: ['greater', 'lesser'] };

/** Answers in ID Challenge Mode: `+` is right and `-` is wrong, on a day in January 2026. */
function play(marks: string, overrides: Partial<Parameters<typeof makeAttempt>[0]> = {}, day = 1) {
  const taxon = overrides.taxon ?? 'mallard';
  return Array.from(marks, (mark, index) =>
    makeAttempt({
      mode: 'id-challenge',
      birdSet: 'all',
      answeredAt: new Date(2026, 0, day, 12, index).toISOString(),
      ...overrides,
      given: mark === '+' ? taxon : 'redhead',
    }),
  );
}

const greater = (marks: string) => play(marks, { taxon: 'greater' });
const lesser = (marks: string) => play(marks, { taxon: 'lesser' });
const tenRight = '++++++++++';

describe('the badge of a look-alike group', () => {
  const badge = (attempts: Attempt[]) => measureGroups(attempts, [scaup])[0];

  it('needs 9 right of the last 10 cards of every bird', () => {
    expect(badge([...greater(tenRight), ...lesser('-+++++++++')])?.earned).toBe(true);
    expect(badge([...greater(tenRight), ...lesser('--++++++++')])?.earned).toBe(false);
    expect(badge([...greater(tenRight), ...lesser('+++++++++')])?.earned).toBe(false);
    expect(badge(greater(tenRight))?.earned).toBe(false);
  });

  it('forgets cards before the last 10, and says how far each bird is', () => {
    const progress = badge([...greater(`----${tenRight}`), ...lesser('+-+')]);
    expect(progress?.birds).toEqual([
      { taxon: 'greater', right: 10, isKnown: true },
      { taxon: 'lesser', right: 2, isKnown: false },
    ]);
  });

  it('stays earned after later misses', () => {
    const attempts = [...greater(tenRight), ...lesser(tenRight), ...greater('-----')];
    expect(badge(attempts)).toMatchObject({ earned: true, birds: [{ isKnown: false }, {}] });
  });

  it('counts only answers from ID Challenge Mode', () => {
    const learning = [...greater(tenRight), ...lesser(tenRight)].map((attempt) => ({
      ...attempt,
      mode: 'learning' as const,
    }));
    expect(badge(learning)?.earned).toBe(false);
  });
});

describe('special streaks', () => {
  const small = makePlayableManifest();
  const tagsOf: Record<string, Partial<PhotoTags>> = {
    drake: {},
    hen: { sex: 'female' },
    eclipse: { plumage: 'eclipse' },
    young: { sex: 'female', age: 'juvenile', plumage: 'juvenile' },
  };
  const photos = Object.entries(tagsOf).flatMap(([id, tags]) =>
    small.photos.slice(0, 1).map((photo) => ({ ...photo, id, tags: { ...photo.tags, ...tags } })),
  );
  const manifest = { ...small, photos };
  const streaksOn = (day: number, attempts: Attempt[]) =>
    listSpecialStreaks(attempts, [manifest], new Date(2026, 0, day, 20));
  const hens = (marks: string, day = 1) => play(marks, { photo: 'hen' }, day);

  it.each(['hen', 'eclipse', 'young'] as const)('start after 10 cards: %s', (kind) => {
    expect(streaksOn(1, play('-+++++++++', { photo: kind }))).toEqual([{ kind, cards: 10 }]);
    expect(streaksOn(1, play('+++++++++', { photo: kind }))).toEqual([]);
  });

  it('do not count drakes in breeding plumage, or answers in Learning Mode', () => {
    expect(streaksOn(1, play(tenRight, { photo: 'drake' }))).toEqual([]);
    expect(streaksOn(1, play(tenRight, { photo: 'hen', mode: 'learning' }))).toEqual([]);
  });

  it('grow with every card, and survive one miss in ten', () => {
    expect(streaksOn(1, hens(`${tenRight}+-+++`))).toEqual([{ kind: 'hen', cards: 15 }]);
  });

  it('end below 9 of the last 10, and then start from nothing', () => {
    expect(streaksOn(1, hens(`${tenRight}-+-`))).toEqual([]);
    expect(streaksOn(1, hens(`${tenRight}-+-+++++++++`))).toEqual([]);
    expect(streaksOn(1, hens(`${tenRight}-+-${tenRight}`))).toEqual([{ kind: 'hen', cards: 10 }]);
  });

  it('go on for as long as the day streak does', () => {
    const attempts = [...hens(tenRight, 1), ...hens('+', 3)];
    expect(streaksOn(3, attempts)).toEqual([{ kind: 'hen', cards: 11 }]);
    expect(streaksOn(5, attempts)).toEqual([{ kind: 'hen', cards: 11 }]);
    expect(streaksOn(6, attempts)).toEqual([]);
    // A new day streak does not bring the old one back.
    expect(streaksOn(6, [...attempts, ...hens('+', 6)])).toEqual([]);
  });

  it('are kept alive by days in any mode', () => {
    const between = play('+', { photo: 'drake', mode: 'learning' }, 3);
    expect(streaksOn(5, [...hens(tenRight, 1), ...between])).toEqual([{ kind: 'hen', cards: 10 }]);
  });
});
