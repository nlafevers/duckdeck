import { describe, expect, it } from 'vitest';
import { makeDeck } from '../content/fixtures';
import { seededRandom } from './random';
import { createRound, isPlayable, roundLengths } from './round';

const deck = makeDeck();
const rounds = Array.from({ length: 300 }, (_, seed) =>
  createRound(deck, { random: seededRandom(seed) }),
);

describe('createRound', () => {
  it('draws 10 cards from different photos', () => {
    for (const round of rounds) {
      expect(round).toHaveLength(10);
      expect(new Set(round.map(({ photo }) => photo.id)).size).toBe(10);
    }
  });

  it.each(roundLengths)('makes a round of %i cards when the deck has enough photos', (length) => {
    const photos = [0, 1].flatMap((copy) =>
      deck.photos.map((source) => {
        const photo = { ...source.photo, id: `${source.photo.id}-${String(copy)}` };
        return { ...source, photo };
      }),
    );
    const round = createRound({ ...deck, photos }, { length });
    expect(new Set(round.map(({ photo }) => photo.id)).size).toBe(length);
  });

  it('matches every card with its photo and species', () => {
    for (const { card, photo, taxon } of rounds.flat()) {
      expect(card.photo).toBe(photo.id);
      expect(photo.taxon).toBe(taxon.id);
    }
  });

  it('offers a new player 4 different choices, including the right answer', () => {
    for (const { taxon, choices } of rounds.flat()) {
      expect(new Set(choices.map(({ id }) => id)).size).toBe(4);
      expect(choices).toContain(taxon);
    }
  });

  it('offers a new player mostly species from other groups', () => {
    const unlike = rounds
      .flat()
      .filter(({ taxon, choices }) =>
        choices.every(({ id, group }) => id === taxon.id || group !== taxon.group),
      );
    expect(unlike.length).toBeGreaterThan(rounds.flat().length / 2);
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
      createRound(
        { ...deck, taxa, distantLookAlikes: [canvasback] },
        { random: seededRandom(seed) },
      ),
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
      expect(isPlayable(small, 10)).toBe(false);
      expect(() => createRound(small)).toThrow('too few photos or species');
    }
  });
});
