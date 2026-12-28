import { describe, expect, it } from 'vitest';
import { makePlayableManifest } from '../content/fixtures';
import { seededRandom } from '../game/random';
import { isToday, mondayOf, toLocalDate } from './dates';
import { makePool } from './fixtures';
import { createPlayerName, isPlayerName, nameCount } from './names';
import { pickDailyQuestions, scoreDaily } from './pick';
import { buildDailyPool } from './pool';
import { poolQuestionSchema } from './protocol';

describe('the questions of the daily challenge', () => {
  const pool = buildDailyPool([makePlayableManifest()]);

  it('fit the format, and have the right bird among the choices', () => {
    expect(pool.length).toBeGreaterThan(0);
    for (const question of pool) {
      expect(poolQuestionSchema.parse(question)).toEqual(question);
      expect(question.choices).toContain(question.taxon);
      expect(question.unknown).toBeLessThan(question.right);
    }
    const worths = pool.map(({ right }) => right);
    expect(worths).toEqual([...worths].sort((a, b) => a - b));
  });

  it('do not use new photos, whose points nobody has tested', () => {
    const manifest = makePlayableManifest();
    const bird = pool[0]?.taxon;
    const photos = manifest.photos.map((photo) => {
      return photo.taxon === bird ? { ...photo, isNew: true as const } : photo;
    });
    const tested = buildDailyPool([{ ...manifest, photos }]);
    expect(tested).toEqual(pool.filter(({ taxon }) => taxon !== bird));
    expect(tested.length).toBeLessThan(pool.length);
  });

  it('are the same each time the site is built', () => {
    expect(buildDailyPool([makePlayableManifest()])).toEqual(pool);
  });
});

describe('the round of a day', () => {
  it('has ten different birds, from easy to hard', () => {
    const pool = makePool();
    for (let seed = 1; seed <= 50; seed++) {
      const round = pickDailyQuestions(pool, new Set(), seededRandom(seed));
      expect(new Set(round.map(({ taxon }) => taxon)).size).toBe(10);
      const worths = round.map(({ right }) => right);
      expect(worths).toEqual([...worths].sort((a, b) => a - b));
    }
  });

  it('avoids photos from the last days while there are others', () => {
    const pool = makePool();
    const recent = new Set(pool.filter((_, index) => index % 2 === 0).map(({ photo }) => photo));
    const round = pickDailyQuestions(pool, recent, seededRandom(3));
    expect(round.filter(({ photo }) => recent.has(photo))).toEqual([]);
    const all = new Set(pool.map(({ photo }) => photo));
    expect(pickDailyQuestions(pool, all, seededRandom(3))).toHaveLength(10);
  });

  it('pays for right answers, a little for “I don’t know”, and nothing for wrong ones', () => {
    const [question] = makePool();
    if (!question) throw new Error('There are questions');
    const { taxon, right, unknown } = question;
    expect(scoreDaily([question], [taxon])).toBe(right);
    expect(scoreDaily([question], [null])).toBe(unknown);
    expect(scoreDaily([question], ['another-bird'])).toBe(0);
    expect(scoreDaily([question], [])).toBe(unknown);
  });
});

describe('the days of the daily challenge', () => {
  it('follow the player’s clock', () => {
    expect(toLocalDate(new Date(2026, 11, 28, 0, 5))).toBe('2026-12-28');
    expect(toLocalDate(new Date(2026, 11, 28, 23, 55))).toBe('2026-12-28');
  });

  it('are in a week that starts on Monday', () => {
    expect(mondayOf('2026-12-27')).toBe('2026-12-21');
    expect(mondayOf('2026-12-28')).toBe('2026-12-28');
    expect(mondayOf('2027-01-03')).toBe('2026-12-28');
  });

  it('count while they last anywhere on Earth', () => {
    const now = new Date('2026-12-28T11:30:00Z');
    expect(isToday('2026-12-27', now)).toBe(true);
    expect(isToday('2026-12-29', now)).toBe(true);
    expect(isToday('2026-12-26', now)).toBe(false);
    expect(isToday('2026-12-30', now)).toBe(false);
  });
});

describe('names on the leaderboard', () => {
  it('come from a list, with enough of them for everybody', () => {
    for (let index = 0; index < 100; index++) {
      const name = createPlayerName();
      expect(name).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+ [1-9][0-9]$/);
      expect(isPlayerName(name)).toBe(true);
    }
    expect(nameCount).toBeGreaterThan(50_000);
  });

  it('are nothing else', () => {
    for (const name of ['', 'Pat', 'Quiet Pintail 042', 'Quiet Pintail 88', 'Quiet Pintail 42 x']) {
      expect(isPlayerName(name)).toBe(false);
    }
  });
});
