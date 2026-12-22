import { describe, expect, it } from 'vitest';
import { makeTaxon } from '../content/fixtures';
import type { Card } from '../content/schema';
import {
  photoPoints,
  questionPoints,
  questionTypes,
  type AskedQuestion,
  type QuestionType,
} from './difficulty';

const mallard = makeTaxon('mallard', { lookAlikes: ['diver'] });
const dabblers = [1, 2, 3, 4].map((number) => makeTaxon(`dabbler-${String(number)}`));
const geese = [1, 2, 3, 4, 5].map((number) =>
  makeTaxon(`goose-${String(number)}`, { group: 'goose' }),
);
const types = Object.keys(questionTypes) as QuestionType[];

/** Ways to answer, from easiest to hardest. */
const answers: Pick<AskedQuestion, 'format' | 'choices' | 'timeLimitMs'>[] = [
  { format: 'choice', choices: [mallard, ...geese.slice(0, 3)], timeLimitMs: null },
  { format: 'choice', choices: [mallard, ...dabblers.slice(0, 3)], timeLimitMs: null },
  { format: 'choice', choices: [mallard, ...dabblers, ...geese.slice(0, 1)], timeLimitMs: null },
  { format: 'typed', choices: [], timeLimitMs: null },
  { format: 'typed', choices: [], timeLimitMs: 30_000 },
];

describe('questionPoints', () => {
  it('starts at zero for naming a species among unlike ones', () => {
    const [easiest] = answers.map((answer) =>
      questionPoints({ taxon: mallard, type: 'species', ...answer }),
    );
    expect(easiest).toBe(0);
  });

  it.each(types)('rises with every harder way to answer a %s question', (type) => {
    const row = answers.map((answer) => questionPoints({ taxon: mallard, type, ...answer }));
    expect(row).toEqual([...new Set(row)].sort((a, b) => a - b));
  });

  it('is lowest for the species alone, and highest for everything together', () => {
    for (const answer of answers) {
      const [species, age, sex, full] = types.map((type) =>
        questionPoints({ taxon: mallard, type, ...answer }),
      ) as [number, number, number, number];
      expect(species).toBeLessThan(Math.min(age, sex));
      expect(full).toBeGreaterThan(Math.max(age, sex));
    }
  });

  it('goes by the choices that were really offered', () => {
    const ask = (choices: AskedQuestion['choices']) =>
      questionPoints({
        taxon: mallard,
        type: 'species',
        format: 'choice',
        choices,
        timeLimitMs: null,
      });
    const unlike = ask([mallard, ...geese.slice(0, 3)]);
    const lookAlike = makeTaxon('diver', { group: 'diver' });
    expect(ask([mallard, lookAlike, ...geese.slice(0, 2)])).toBeGreaterThan(unlike);
    // Six choices are harder than four, even without similar species.
    expect(ask([mallard, ...geese])).toBeGreaterThan(unlike);
  });
});

describe('photoPoints', () => {
  const card: Card = {
    id: 'card',
    photo: 'photo',
    crop: null,
    ratings: { species: 900, sex: 1000, age: 950, eclipse: 1100 },
  };

  it('goes by the hardest thing that the question asks', () => {
    expect(types.map((type) => photoPoints(card, type))).toEqual([900, 950, 1000, 1100]);
  });

  it('is null when the photo does not settle an answer', () => {
    const unknownAge = { ...card, ratings: { ...card.ratings, age: null } };
    expect(types.map((type) => photoPoints(unknownAge, type))).toEqual([900, null, 1000, null]);
  });
});
