import { describe, expect, it } from 'vitest';
import { makeTaxon } from '../content/fixtures';
import type { Asked } from './difficulty';
import { askSpecies, makeEngineCard } from './fixtures';
import { scoreAnswer, worthOf, type Outcome, type ScoredPart } from './points';

const taxon = makeTaxon('gadwall', { confusion: { breedingMale: 'medium', other: 'high' } });
const average = makeEngineCard('average', {
  taxon,
  tags: { distance: 'medium', light: 'flat', view: 'front' },
});
const hard = makeEngineCard('hard', {
  taxon,
  tags: { sex: 'female', distance: 'far', pose: 'flying', light: 'backlit' },
});

const species = (outcome: Outcome, choiceCount = 4): ScoredPart => ({
  asked: askSpecies(),
  choiceCount,
  outcome,
});
const askSex: Asked = { subject: 'sex', way: 'both' };

describe('worthOf', () => {
  it('is 1.25 for the average card, which the typical player gets right 80% of the time', () => {
    // The card's first guess is within a tenth of a step of zero.
    expect(worthOf(average, species('right'))).toBeCloseTo(1.25, 1);
  });

  it('grows with the difficulty of the photo and of the question', () => {
    const typed = { asked: askSpecies('typed'), choiceCount: 0 };
    expect(worthOf(hard, species('right'))).toBeGreaterThan(1.8);
    expect(worthOf(hard, typed)).toBeGreaterThan(worthOf(hard, species('right')));
  });
});

describe('scoreAnswer', () => {
  it('adds up the parts that are right', () => {
    const sex: ScoredPart = { asked: askSex, choiceCount: 2, outcome: 'right' };
    const both = scoreAnswer(hard, [species('right'), sex]);
    const onlySex = scoreAnswer(hard, [species('wrong'), sex]);
    expect(onlySex).toBeGreaterThan(1);
    expect(both).toBeCloseTo(onlySex + worthOf(hard, species('right')));
  });

  it('gives and takes nothing for a wrong answer', () => {
    expect(scoreAnswer(hard, [species('wrong')])).toBe(0);
  });

  it('pays "I don\'t know" as much as blind guesses earn on average', () => {
    const guessing = scoreAnswer(hard, [species('right')]) / 4;
    expect(scoreAnswer(hard, [species('unknown')])).toBeCloseTo(guessing);
    expect(scoreAnswer(hard, [species('unknown', 0)])).toBe(0);
  });
});
