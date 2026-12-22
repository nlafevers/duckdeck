import { describe, expect, it } from 'vitest';
import { makeTaxon } from '../content/fixtures';
import { rateCard } from '../content/rating';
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
  it('starts one step apart where the ratings from tags are 120 points apart', () => {
    const rating = ({ tags, crop, taxon }: typeof drake) => rateCard(tags, crop, taxon).species;
    const steps = (card: typeof drake) => rateDifficulty(card, askSpecies()).value;
    expect(steps(hen) - steps(drake)).toBeCloseTo((rating(hen) - rating(drake)) / 120);
    expect(steps(flying) - steps(drake)).toBeCloseTo((rating(flying) - rating(drake)) / 120);
  });

  it('is zero for a card with average points and unlike choices', () => {
    // 75 points for distance, 75 for a species confused with others, and 50 for one field mark.
    const taxon = makeTaxon('gadwall', { confusion: { breedingMale: 'medium', other: 'high' } });
    const average = makeEngineCard('average', { taxon, tags: { distance: 'medium' } });
    expect(rateDifficulty(average, askSpecies('unlike')).value).toBeCloseTo(0);
  });

  it('gets harder from unlike choices to typing, and with a time limit', () => {
    const ways = (['unlike', 'same-group', 'look-alikes', 'typed'] as const).map(
      (way) => rateDifficulty(drake, askSpecies(way)).value,
    );
    expect(ways).toEqual([...ways].sort((a, b) => a - b));
    expect(rateDifficulty(drake, { ...askSpecies('typed'), timed: true }).value).toBeGreaterThan(
      ways.at(-1) ?? 0,
    );
  });

  it('depends on what is asked', () => {
    const sex: Asked = { subject: 'sex', way: 'both', timed: false };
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
