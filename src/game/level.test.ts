import { describe, expect, it } from 'vitest';
import { makeCuratedPhoto } from '../content/fixtures';
import type { PhotoTags } from '../content/schema';
import { answersToUnlock, newStanding, photoLevel, updateStanding, type Standing } from './level';

const easiest = makeCuratedPhoto(1).tags;

describe('photoLevel', () => {
  it.each<[string, Partial<PhotoTags>, number]>([
    ['a close drake in breeding plumage', {}, 1],
    ['a bird whose sexes look alike', { sex: 'unknown' }, 1],
    ['a hen', { sex: 'female' }, 2],
    ['a drake seen from the front', { view: 'front' }, 2],
    ['a bird in flight', { pose: 'flying', view: 'below' }, 3],
    ['a drake in eclipse plumage', { plumage: 'eclipse' }, 3],
    ['a distant bird in flight', { pose: 'flying', distance: 'far' }, 4],
    ['a backlit bird', { light: 'backlit' }, 4],
    ['a young bird', { age: 'juvenile', plumage: 'juvenile' }, 5],
    ['a bird in poor light', { light: 'low' }, 5],
  ])('puts %s at the right level', (_, tags, level) => {
    expect(photoLevel({ ...easiest, ...tags })).toBe(level);
  });
});

describe('updateStanding', () => {
  function answer(standing: Standing, level: 1 | 2 | 3, skill: number, times: number): Standing {
    let result = standing;
    for (let count = 0; count < times; count++) result = updateStanding(result, level, skill);
    return result;
  }

  it('unlocks the next level only with enough skill and enough answers', () => {
    expect(answer(newStanding, 1, 1200, answersToUnlock - 1).unlocked).toBe(1);
    expect(answer(newStanding, 1, 1200, answersToUnlock)).toEqual({ unlocked: 2, answers: 0 });
    expect(answer(newStanding, 1, 1149, 100).unlocked).toBe(1);
  });

  it('unlocks one level at a time', () => {
    expect(answer(newStanding, 1, 2000, answersToUnlock + 5).unlocked).toBe(2);
  });

  it('never locks a level again', () => {
    expect(answer({ unlocked: 2, answers: 3 }, 2, 900, 30).unlocked).toBe(2);
    expect(updateStanding(newStanding, 3, 900).unlocked).toBe(3);
  });

  it('does not count answers at earlier levels', () => {
    expect(answer({ unlocked: 2, answers: 0 }, 1, 1400, 50)).toEqual({ unlocked: 2, answers: 0 });
  });
});
