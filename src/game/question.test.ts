import { describe, expect, it } from 'vitest';
import { makeDeck, makeTaxon } from '../content/fixtures';
import type { PhotoTags, Taxon } from '../content/schema';
import type { Deck } from './deck';
import { answerRules, type AnswerType, type QuestionType } from './difficulty';
import { createQuestion, isCorrect, knowsSpecies, type Question } from './question';
import { seededRandom } from './random';

/** Ten species: a Mallard, four other dabblers, two look-alike divers, and three sea ducks. */
const species = [
  makeTaxon('mallard', { lookAlikes: ['diver-1', 'diver-2'] }),
  ...[1, 2, 3, 4].map((number) => makeTaxon(`dabbler-${String(number)}`)),
  ...[1, 2].map((number) => makeTaxon(`diver-${String(number)}`, { group: 'diver' })),
  ...[1, 2, 3].map((number) => makeTaxon(`sea-duck-${String(number)}`, { group: 'sea-duck' })),
];
const [mallard] = species as [Taxon];
const deck: Deck = { ...makeDeck(), taxa: species.map((taxon) => ({ taxon, weight: 1 })) };

interface Asked {
  type?: QuestionType;
  from?: Deck;
  taxon?: Taxon;
  tags?: Partial<PhotoTags>;
}

function ask(
  answerType: AnswerType,
  seed: number,
  { type = 'species', from = deck, taxon = mallard, tags = {} }: Asked = {},
): Question {
  const [first] = from.photos;
  const card = first?.cards[0];
  const rules = answerRules.find((entry) => entry.type === answerType);
  if (!first || !card || !rules) throw new Error('The deck is empty');
  const photo = { ...first.photo, tags: { ...first.photo.tags, ...tags } };
  const about = { source: { ...first, photo }, taxon };
  return createQuestion(card, about, type, rules, 1000, from, seededRandom(seed));
}

const seeds = Array.from({ length: 40 }, (_, seed) => seed);

function wrongIds({ choices, taxon }: Question): string[] {
  return choices.filter(({ id }) => id !== taxon.id).map(({ id }) => id);
}

describe('createQuestion', () => {
  it('offers four unlike species, or four from the same group', () => {
    for (const seed of seeds) {
      const first = ask('unlike', seed);
      expect(first.choices).toHaveLength(4);
      for (const { group } of first.choices.filter((choice) => choice !== mallard)) {
        expect(group).toBe('sea-duck');
      }
      const second = ask('same-group', seed);
      expect(second.choices).toHaveLength(4);
      for (const { group } of second.choices) expect(group).toBe('dabbler');
    }
  });

  it('offers six choices with every look-alike', () => {
    for (const seed of seeds) {
      const question = ask('look-alikes', seed);
      expect(question.choices).toHaveLength(6);
      expect(wrongIds(question)).toEqual(expect.arrayContaining(['diver-1', 'diver-2']));
    }
  });

  it('asks for the name, with or without a clock', () => {
    expect(ask('typed', 1)).toMatchObject({ format: 'typed', choices: [], timeLimitMs: null });
    expect(ask('timed', 1)).toMatchObject({ format: 'typed', choices: [], timeLimitMs: 30_000 });
    expect(ask('timed', 1).names).toEqual(species);
  });

  it('adds one look-alike from another flyway to every kind of choices when the player wants them', () => {
    const visitor = makeTaxon('visitor');
    const taxa = deck.taxa.map((entry) =>
      entry.taxon === mallard
        ? { ...entry, taxon: { ...mallard, lookAlikes: ['visitor'] } }
        : entry,
    );
    const wider = { ...deck, taxa, distantLookAlikes: [visitor] };
    const [entry] = taxa;
    for (const type of ['unlike', 'same-group', 'look-alikes'] as const) {
      const question = ask(type, 1, { from: wider, taxon: entry?.taxon });
      expect(question.choices).toContain(visitor);
    }
  });

  it('asks about the traits that go with the kind of question', () => {
    expect(ask('typed', 1).traits).toEqual({});
    expect(ask('typed', 1, { type: 'species-sex' }).traits).toEqual({ sex: 'drake' });
    expect(ask('typed', 1, { type: 'species-age' }).traits).toEqual({ age: 'adult' });
    const eclipse = ask('typed', 1, { type: 'full', tags: { plumage: 'eclipse' } });
    expect(eclipse.traits).toEqual({ sex: 'drake', age: 'adult', eclipse: 'yes' });
  });

  it('gives more time when there is more to answer', () => {
    expect(ask('timed', 1, { type: 'full' }).timeLimitMs).toBe(40_000);
  });
});

describe('isCorrect', () => {
  it('compares the answer with the species on the card', () => {
    const question = ask('unlike', 1);
    for (const answer of question.choices) {
      expect(isCorrect({ question, answer, traits: {} })).toBe(answer === mallard);
    }
    expect(isCorrect({ question, answer: null, traits: {} })).toBe(false);
  });

  it('needs every part of the answer to be right', () => {
    const question = ask('unlike', 1, { type: 'full' });
    const right = { sex: 'drake', age: 'adult', eclipse: 'no' } as const;
    expect(isCorrect({ question, answer: mallard, traits: right })).toBe(true);
    for (const traits of [{ ...right, sex: 'hen' as const }, { sex: 'drake' as const }, {}]) {
      expect(isCorrect({ question, answer: mallard, traits })).toBe(false);
      expect(knowsSpecies({ question, answer: mallard })).toBe(true);
    }
  });
});
