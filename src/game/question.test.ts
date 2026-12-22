import { describe, expect, it } from 'vitest';
import { makeDeck, makeTaxon } from '../content/fixtures';
import type { Taxon } from '../content/schema';
import type { Deck } from './deck';
import type { Level } from './level';
import { createQuestion, formatDifficulty, isCorrect, type Question } from './question';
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

function ask(level: Level, seed: number, from: Deck = deck): Question {
  const [source] = from.photos;
  const card = source?.cards[0];
  if (!source || !card) throw new Error('The deck is empty');
  return createQuestion(card, source, mallard, level, from, seededRandom(seed));
}

const seeds = Array.from({ length: 40 }, (_, seed) => seed);

function wrongIds({ choices, taxon }: Question): string[] {
  return choices.filter(({ id }) => id !== taxon.id).map(({ id }) => id);
}

describe('createQuestion', () => {
  it('offers unlike species from other groups at Level 1, and from the same group at Level 2', () => {
    for (const seed of seeds) {
      const first = ask(1, seed);
      expect(first.choices).toHaveLength(4);
      for (const { group } of first.choices.filter((choice) => choice !== mallard)) {
        expect(group).toBe('sea-duck');
      }
      const second = ask(2, seed);
      expect(second.choices).toHaveLength(4);
      for (const { group } of second.choices) expect(group).toBe('dabbler');
    }
  });

  it('offers six choices with every look-alike at Level 3', () => {
    for (const seed of seeds) {
      const question = ask(3, seed);
      expect(question.choices).toHaveLength(6);
      expect(wrongIds(question)).toEqual(expect.arrayContaining(['diver-1', 'diver-2']));
    }
  });

  it('asks for typed names some of the time at Level 4, and always at Level 5', () => {
    const formats = (level: Level) => new Set(seeds.map((seed) => ask(level, seed).format));
    expect(formats(3)).toEqual(new Set(['choice']));
    expect(formats(4)).toEqual(new Set(['choice', 'typed']));
    expect(formats(5)).toEqual(new Set(['typed']));
    expect(ask(4, 1).timeLimitMs).toBeNull();
    expect(ask(5, 1)).toMatchObject({ choices: [], timeLimitMs: 30_000 });
    expect(ask(5, 1).names).toEqual(species);
  });

  it('adds one look-alike from another flyway at every level when the player wants them', () => {
    const visitor = makeTaxon('visitor');
    const taxa = deck.taxa.map((entry) =>
      entry.taxon === mallard
        ? { ...entry, taxon: { ...mallard, lookAlikes: ['visitor'] } }
        : entry,
    );
    const wider = { ...deck, taxa, distantLookAlikes: [visitor] };
    const [source] = wider.photos;
    const [entry] = taxa;
    if (!source?.cards[0] || !entry) throw new Error('The deck is empty');
    for (const level of [1, 2, 3] as const) {
      const random = seededRandom(level);
      const question = createQuestion(source.cards[0], source, entry.taxon, level, wider, random);
      expect(question.choices).toContain(visitor);
    }
  });
});

describe('formatDifficulty', () => {
  it('rises with every level', () => {
    const difficulty = (level: Level, format: Question['format']) => {
      const question = seeds
        .map((seed) => ask(level, seed))
        .find((asked) => asked.format === format);
      if (!question) throw new Error('No such question');
      return formatDifficulty(question);
    };
    const steps = [
      difficulty(1, 'choice'),
      difficulty(2, 'choice'),
      difficulty(3, 'choice'),
      difficulty(4, 'typed'),
      difficulty(5, 'typed'),
    ];
    expect(steps[0]).toBe(0);
    expect(steps).toEqual([...new Set(steps)].sort((a, b) => a - b));
  });
});

describe('isCorrect', () => {
  it('compares the answer with the species on the card', () => {
    const question = ask(1, 1);
    for (const answer of question.choices) {
      expect(isCorrect({ question, answer })).toBe(answer === mallard);
    }
    expect(isCorrect({ question, answer: null })).toBe(false);
  });
});
