import { describe, expect, it } from 'vitest';
import { makeDeck } from '../content/fixtures';
import type { Random } from './random';
import { createRound, isCorrect, isPlayable } from './round';

/** A small repeatable random number generator (mulberry32), so failures can be reproduced. */
function seededRandom(seed: number): Random {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const deck = makeDeck();
const rounds = Array.from({ length: 300 }, (_, seed) => createRound(deck, seededRandom(seed)));

describe('createRound', () => {
  it('draws 10 cards from different photos', () => {
    for (const round of rounds) {
      expect(round).toHaveLength(10);
      expect(new Set(round.map(({ photo }) => photo.id)).size).toBe(10);
    }
  });

  it('matches every card with its photo and species', () => {
    for (const { card, photo, taxon } of rounds.flat()) {
      expect(card.photo).toBe(photo.id);
      expect(photo.taxon).toBe(taxon.id);
    }
  });

  it('offers 4 different choices, including the right answer', () => {
    for (const { taxon, choices } of rounds.flat()) {
      expect(new Set(choices.map(({ id }) => id)).size).toBe(4);
      expect(choices).toContain(taxon);
    }
  });

  it('never offers a wrong answer from the same species group', () => {
    for (const { taxon, choices } of rounds.flat()) {
      const wrong = choices.filter(({ id }) => id !== taxon.id);
      expect(wrong.map(({ group }) => group)).not.toContain(taxon.group);
    }
  });

  it('shows a species at most twice in a round when the deck allows it', () => {
    for (const round of rounds) {
      for (const { taxon } of deck.taxa) {
        expect(round.filter((question) => question.taxon === taxon).length).toBeLessThanOrEqual(2);
      }
    }
  });

  it('puts the right answer in every position, and uses every photo and crop', () => {
    const questions = rounds.flat();
    const positions = new Set(questions.map(({ taxon, choices }) => choices.indexOf(taxon)));
    expect(positions).toEqual(new Set([0, 1, 2, 3]));
    expect(new Set(questions.map(({ card }) => card.id)).size).toBe(
      deck.photos.flatMap(({ cards }) => cards).length,
    );
  });

  it('draws common species more often than uncommon ones, and those more often than rare ones', () => {
    const count = (id: string) => rounds.flat().filter(({ taxon }) => taxon.id === id).length;
    // One species per abundance, so that the limit of two cards per round matters little.
    expect(count('mallard')).toBeGreaterThan(count('coot') * 1.1);
    expect(count('coot')).toBeGreaterThan(count('ruddy-duck') * 1.1);
    expect(count('ruddy-duck')).toBeGreaterThan(0);
  });

  it('repeats a species more often when the deck is small', () => {
    const kept = ['mallard', 'redhead', 'bufflehead', 'ruddy-duck'];
    const photos = deck.photos.filter(({ photo }) => kept.includes(photo.taxon));
    expect(createRound({ ...deck, photos })).toHaveLength(10);
  });

  it("fills up with the answer's own species group when there are too few others", () => {
    const taxa = deck.taxa.map(({ taxon, weight }) => ({
      taxon: { ...taxon, group: 'goose' as const },
      weight,
    }));
    for (const { taxon, choices } of createRound({ ...deck, taxa })) {
      expect(new Set(choices.map(({ id }) => id)).size).toBe(4);
      expect(choices).toContain(taxon);
    }
  });

  it('offers a look-alike from another flyway only for the species it resembles', () => {
    const [redhead] = deck.taxa.filter(({ taxon }) => taxon.id === 'redhead');
    if (!redhead) throw new Error('The deck has no Redhead');
    const canvasback = { ...redhead.taxon, id: 'canvasback', lookAlikes: ['redhead'] };
    const taxa = deck.taxa.map((entry) =>
      entry === redhead
        ? { ...redhead, taxon: { ...redhead.taxon, lookAlikes: ['canvasback'] } }
        : entry,
    );
    const questions = Array.from({ length: 50 }, (_, seed) =>
      createRound({ ...deck, taxa, distantLookAlikes: [canvasback] }, seededRandom(seed)),
    ).flat();

    for (const { taxon, choices } of questions) {
      expect(choices).toHaveLength(4);
      expect(taxon.id).not.toBe('canvasback');
      expect(choices.includes(canvasback)).toBe(taxon.id === 'redhead');
    }
  });

  it('refuses a deck with too few photos or species', () => {
    for (const small of [
      { ...deck, photos: deck.photos.slice(0, 9) },
      { ...deck, taxa: deck.taxa.slice(0, 3) },
    ]) {
      expect(isPlayable(small)).toBe(false);
      expect(() => createRound(small)).toThrow('too few photos or species');
    }
  });
});

describe('isCorrect', () => {
  it('compares the answer with the species on the card', () => {
    const [question] = createRound(deck);
    if (!question) throw new Error('The round is empty');
    for (const answer of question.choices) {
      expect(isCorrect({ question, answer })).toBe(answer === question.taxon);
    }
  });
});
