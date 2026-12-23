import { describe, expect, it } from 'vitest';
import { makeTaxon } from '../content/fixtures';
import {
  difficultyParts,
  firstGuess,
  knownSubjects,
  noCorrections,
  partKeys,
  rateDifficulty,
  type Asked,
  type Corrections,
} from './difficulty';
import { askSpecies, makeEngineCard } from './fixtures';

const drake = makeEngineCard('drake');
const hen = makeEngineCard('hen', { tags: { sex: 'female' } });
const flying = makeEngineCard('flying', { tags: { pose: 'flying', distance: 'far' } });

describe('rateDifficulty', () => {
  it('is zero for the average card with unlike choices', () => {
    // Seen from the front at a medium distance in flat light, with one field mark, and a species
    // that is sometimes confused with others.
    const taxon = makeTaxon('gadwall', { confusion: { breedingMale: 'medium', other: 'high' } });
    const average = makeEngineCard('average', {
      taxon,
      tags: { distance: 'medium', light: 'flat', view: 'front' },
    });
    expect(Math.abs(rateDifficulty(average, askSpecies('unlike')).value)).toBeLessThan(0.15);
  });

  it('gets harder from unlike choices to typing', () => {
    const ways = (['unlike', 'same-group', 'look-alikes', 'typed'] as const).map(
      (way) => rateDifficulty(drake, askSpecies(way)).value,
    );
    expect(ways).toEqual([...ways].sort((a, b) => a - b));
  });

  it('gets harder the less time there is to answer, or to see the photo', () => {
    const withLimits = (answer: number | null, photo: number | null) =>
      rateDifficulty(drake, {
        ...askSpecies(),
        limits: {
          answerMs: answer && answer * 1000,
          photoMs: photo && photo * 1000,
        },
      }).value;
    const free = rateDifficulty(drake, askSpecies()).value;
    expect(withLimits(null, null)).toBe(free);
    for (const steps of [
      [30, 20, 10].map((seconds) => withLimits(seconds, null)),
      [10, 5, 3, 2].map((seconds) => withLimits(null, seconds)),
    ]) {
      expect([free, ...steps]).toEqual([free, ...steps].sort((a, b) => a - b));
      expect(new Set(steps).size).toBe(steps.length);
    }
    expect(withLimits(10, 2)).toBeGreaterThan(withLimits(null, 2));
    // A photo that shows until time is up is no harder than the timer alone.
    expect(withLimits(10, 10)).toBe(withLimits(10, null));
  });

  it('depends on what is asked', () => {
    const sex: Asked = { subject: 'sex', way: 'both' };
    expect(rateDifficulty(hen, sex).value).toBeLessThan(rateDifficulty(hen, askSpecies()).value);
  });

  it('adds what many answers have corrected, and becomes more certain', () => {
    const asked = askSpecies();
    const corrections: Corrections = {
      ...noCorrections,
      photo: new Map([[partKeys(drake, asked).photo, { value: 1.5, variance: 0.05 }]]),
    };
    const before = rateDifficulty(drake, asked);
    const after = rateDifficulty(drake, asked, corrections);
    expect(after.value - before.value).toBeCloseTo(1.5);
    expect(before.variance - after.variance).toBeCloseTo(0.35);
    // Another photo of the same bird is not affected.
    const other = makeEngineCard('other');
    expect(rateDifficulty(other, asked, corrections)).toEqual(rateDifficulty(other, asked));
  });
});

describe('partKeys', () => {
  it('shares the bird between photos, and the photo between ways of asking', () => {
    const drakeKeys = partKeys(drake, askSpecies());
    expect(partKeys(flying, askSpecies())).toMatchObject({ bird: drakeKeys.bird });
    expect(partKeys(hen, askSpecies())).toMatchObject({ view: drakeKeys.view });
    expect(partKeys(hen, askSpecies()).bird).not.toBe(drakeKeys.bird);
    expect(partKeys(drake, askSpecies('typed')).photo).toBe(drakeKeys.photo);
    expect(partKeys(drake, askSpecies('typed')).question).not.toBe(drakeKeys.question);
  });
});

describe('firstGuess', () => {
  it('knows nothing about the photo itself', () => {
    expect(firstGuess(flying, askSpecies()).photo).toBe(0);
    expect(Object.keys(firstGuess(flying, askSpecies())).sort()).toEqual(
      [...difficultyParts].sort(),
    );
  });
});

describe('knownSubjects', () => {
  it('leaves out what the tags do not settle', () => {
    expect(knownSubjects(drake)).toEqual(['species', 'sex', 'age', 'eclipse']);
    const unclear = makeEngineCard('unclear', {
      tags: { sex: 'unknown', age: 'unknown', plumage: 'unknown' },
    });
    expect(knownSubjects(unclear)).toEqual(['species']);
  });
});
