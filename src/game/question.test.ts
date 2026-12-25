import { describe, expect, it } from 'vitest';
import { makeDeck, makeForm, makeForms, makeTaxon } from '../content/fixtures';
import type { PhotoTags, Taxon } from '../content/schema';
import type { Trait } from '../content/traits';
import type { Asked, SpeciesWay } from '../engine/difficulty';
import { toEngineCard, type Deck } from './deck';
import {
  createQuestion,
  gradeResponse,
  isCorrect,
  isPartlyRight,
  sumPoints,
  type Question,
  type Response,
} from './question';
import { seededRandom } from './random';

/** Ten species: a Mallard, four other dabblers, two look-alike divers, and three sea ducks. */
const species = [
  makeTaxon('mallard', { lookAlikes: ['diver-1', 'diver-2'] }),
  ...[1, 2, 3, 4].map((number) => makeTaxon(`dabbler-${String(number)}`)),
  ...[1, 2].map((number) => makeTaxon(`diver-${String(number)}`, { group: 'diver' })),
  ...[1, 2, 3].map((number) => makeTaxon(`sea-duck-${String(number)}`, { group: 'sea-duck' })),
];
const [mallard] = species as [Taxon];
const [, teal] = species as [Taxon, Taxon];
const deck: Deck = { ...makeDeck(), taxa: species.map((taxon) => ({ taxon, weight: 1 })) };

interface AskOptions {
  way?: SpeciesWay;
  choiceCount?: number;
  others?: Trait[];
  from?: Deck;
  taxon?: Taxon;
  tags?: Partial<PhotoTags>;
  seed?: number;
}

function ask({
  way = 'unlike',
  choiceCount = 4,
  others = [],
  from = deck,
  taxon = mallard,
  tags = {},
  seed = 1,
}: AskOptions = {}): Question {
  const [first] = from.photos;
  const card = first?.cards[0];
  if (!first || !card) throw new Error('The deck is empty');
  const photo = { ...first.photo, tags: { ...first.photo.tags, ...tags } };
  const plan = (asked: Asked, count: number) => ({
    asked,
    choiceCount: count,
    difficulty: 0,
    chance: 0.8,
  });
  const planned = {
    parts: [
      plan({ subject: 'species', way }, choiceCount),
      ...others.map((subject) => plan({ subject, way: 'both' }, 2)),
    ],
  };
  return createQuestion(
    planned,
    { card: toEngineCard(card, photo, taxon), source: { ...first, photo }, taxon },
    from,
    seededRandom(seed),
  );
}

const seeds = Array.from({ length: 40 }, (_, seed) => seed);

function wrongIds({ choices, taxon }: Question): string[] {
  return choices.filter(({ id }) => id !== taxon.id).map(({ id }) => id);
}

describe('createQuestion', () => {
  it('offers three or four unlike species, or four from the same group', () => {
    for (const seed of seeds) {
      const easiest = ask({ choiceCount: 3, seed });
      expect(easiest.choices).toHaveLength(3);
      expect(easiest.choices).toContain(mallard);
      expect(easiest.parts[0]?.choices).toEqual(easiest.choices.map(({ id }) => id));
      const unlike = ask({ seed });
      expect(unlike.choices).toHaveLength(4);
      for (const { group } of unlike.choices.filter((choice) => choice !== mallard)) {
        expect(group).toBe('sea-duck');
      }
      const alike = ask({ way: 'same-group', seed });
      expect(alike.choices).toHaveLength(4);
      for (const { group } of alike.choices) expect(group).toBe('dabbler');
    }
  });

  it('puts the right answer in every position', () => {
    const positions = seeds.map((seed) => ask({ seed }).choices.indexOf(mallard));
    expect(new Set(positions)).toEqual(new Set([0, 1, 2, 3]));
  });

  it('offers six choices with every look-alike', () => {
    for (const seed of seeds) {
      const question = ask({ way: 'look-alikes', choiceCount: 6, seed });
      expect(question.choices).toHaveLength(6);
      expect(wrongIds(question)).toEqual(expect.arrayContaining(['diver-1', 'diver-2']));
    }
  });

  it('offers nothing to choose from when the player types', () => {
    expect(ask({ way: 'typed', choiceCount: 0 })).toMatchObject({
      choices: [],
      parts: [{ choices: [], expected: 'mallard' }],
    });
  });

  it('adds one look-alike from another flyway to the choices when the player wants them', () => {
    const visitor = makeTaxon('visitor');
    const lonely = { ...mallard, lookAlikes: ['visitor'] };
    const wider = { ...deck, distantLookAlikes: [visitor] };
    for (const choiceCount of [3, 4, 6]) {
      const question = ask({ way: 'same-group', choiceCount, from: wider, taxon: lonely });
      expect(question.choices).toContain(visitor);
      expect(question.choices).toHaveLength(choiceCount);
    }
  });

  it('knows the right answers about the sex, age, and plumage', () => {
    const { parts } = ask({ others: ['sex', 'age', 'eclipse'], tags: { plumage: 'eclipse' } });
    expect(parts.slice(1)).toMatchObject([
      { expected: 'drake', choices: ['drake', 'hen'] },
      { expected: 'adult', choices: ['adult', 'young'] },
      { expected: 'yes', choices: ['yes', 'no'] },
    ]);
  });
});

describe('a question about the form', () => {
  const island = { ...mallard, ...makeForms(makeForm('island'), makeForm('coastal')) };
  const question = ask({ taxon: island, others: ['form', 'sex'], tags: { form: 'island' } });
  const respond = (species: Taxon | null, traits: Response['traits']) =>
    gradeResponse(question, { species, traits, typed: null, hints: [] });

  it('offers the listed forms, and one choice for all the others', () => {
    expect(question.parts[1]).toMatchObject({
      expected: 'island',
      choices: ['island', 'coastal', 'other'],
    });
  });

  it('gives credit for the species when only the form is wrong', () => {
    const answered = respond(island, { form: 'coastal', sex: 'drake' });
    expect(isPartlyRight(answered)).toBe(true);
    expect(answered.parts.map(({ outcome }) => outcome)).toEqual(['right', 'wrong', 'right']);
    const perfect = respond(island, { form: 'island', sex: 'drake' });
    expect(isCorrect(perfect)).toBe(true);
    expect(sumPoints(perfect.parts)).toBeGreaterThan(sumPoints(answered.parts));
    expect(answered.parts[0]?.points).toBe(perfect.parts[0]?.points);
  });

  it('is asked only after the right species', () => {
    const subjects = (species: Taxon | null) =>
      respond(species, { sex: 'drake' }).parts.map(({ asked }) => asked.subject);
    expect(subjects(teal)).toEqual(['species', 'sex']);
    expect(subjects(null)).toEqual(['species', 'sex']);
    expect(subjects(island)).toEqual(['species', 'form', 'sex']);
  });
});

describe('gradeResponse', () => {
  const respond = (question: Question, response: Partial<Response>) =>
    gradeResponse(question, { species: null, traits: {}, typed: null, hints: [], ...response });
  const question = ask({ others: ['sex'] });

  it('gives points for each part that is right', () => {
    const both = respond(question, { species: mallard, traits: { sex: 'drake' } });
    expect(isCorrect(both)).toBe(true);
    const [name, sex] = both.parts;
    expect(name?.points).toBeGreaterThanOrEqual(1);
    expect(sex?.points).toBeGreaterThanOrEqual(1);

    const partly = respond(question, { species: teal, traits: { sex: 'drake' } });
    expect(isCorrect(partly)).toBe(false);
    expect(isPartlyRight(partly)).toBe(true);
    expect(partly.parts.map(({ outcome, points }) => [outcome, points])).toEqual([
      ['wrong', 0],
      ['right', sex?.points],
    ]);
  });

  it('gives as much for "I don\'t know" as a blind guess earns on average', () => {
    const [right] = respond(question, { species: mallard }).parts;
    const [unknown, sex] = respond(question, {}).parts;
    expect(unknown).toMatchObject({ outcome: 'unknown', given: null });
    expect(unknown?.points).toBeCloseTo((right?.points ?? 0) / 4, 0);
    expect(unknown?.points).toBeGreaterThan(0);
    expect(sex?.outcome).toBe('unknown');
    const typed = ask({ way: 'typed', choiceCount: 0 });
    expect(respond(typed, {}).parts[0]?.points).toBe(0);
  });

  it('gives points in tenths, which add up without rounding errors', () => {
    expect(sumPoints([{ points: 0.1 }, { points: 0.2 }])).toBe(0.3);
    const { parts } = respond(question, { species: mallard, traits: { sex: 'drake' } });
    for (const { points } of parts) expect(points).toBe(Number(points.toFixed(1)));
  });
});
