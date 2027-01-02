import { describe, expect, it } from 'vitest';
import { makeDeck } from '../content/fixtures';
import { createPlayer, type StartingLevel } from '../engine/player';
import { seededRandom } from '../game/random';
import { createRound, isPlayable, roundLengths } from './round';

const easyDeck = makeDeck();
/** Every third photo is a distant hen in flight. */
const deck = {
  ...easyDeck,
  photos: easyDeck.photos.map((source, index) => {
    const hard = { sex: 'female', pose: 'flying', distance: 'far' } as const;
    const tags = { ...source.photo.tags, ...(index % 3 === 0 ? hard : {}) };
    return { ...source, photo: { ...source.photo, tags } };
  }),
};

function playAs(level: StartingLevel, options: Parameters<typeof createRound>[1] = {}) {
  return Array.from({ length: 100 }, (_, seed) =>
    createRound(deck, { player: createPlayer(level), random: seededRandom(seed), ...options }),
  ).map(({ questions }) => questions);
}

const rounds = playAs('average');

describe('createRound', () => {
  it('draws 10 cards from different photos', () => {
    for (const round of rounds) {
      expect(round).toHaveLength(10);
      expect(new Set(round.map(({ card }) => card.photo)).size).toBe(10);
    }
  });

  it.each(roundLengths)('makes a round of %i cards when the deck has enough photos', (length) => {
    const photos = [0, 1].flatMap((copy) =>
      deck.photos.map((source) => {
        const id = `${source.photo.id}-${String(copy)}`;
        const cards = source.cards.map((card) => ({
          ...card,
          id: `${card.id}-${String(copy)}`,
          photo: id,
        }));
        return { ...source, photo: { ...source.photo, id }, cards };
      }),
    );
    const { questions } = createRound({ ...deck, photos }, { length });
    expect(new Set(questions.map(({ card }) => card.photo)).size).toBe(length);
  });

  it('matches every card with its photo and species', () => {
    for (const { card, source, taxon, choices } of rounds.flat()) {
      expect(card.photo).toBe(source.photo.id);
      expect(source.photo.taxon).toBe(taxon.id);
      if (choices.length > 0) expect(choices).toContain(taxon);
      expect(new Set(choices.map(({ id }) => id)).size).toBe(choices.length);
    }
  });

  it('gives beginners easier questions than experts', () => {
    const beginner = playAs('beginner').flat();
    const expert = playAs('expert').flat();
    const typed = (questions: typeof expert) =>
      questions.filter(({ choices }) => choices.length === 0).length / questions.length;
    expect(typed(beginner)).toBeLessThan(0.05);
    expect(typed(expert)).toBeGreaterThan(0.5);
    expect(beginner.some(({ choices }) => choices.length === 3)).toBe(true);
    expect(beginner.every(({ parts }) => parts.length === 1)).toBe(true);
    expect(expert.some(({ parts }) => parts.length > 1)).toBe(true);
  });

  it('suggests names only when the player wants that', () => {
    const waysOf = (questions: typeof rounds) =>
      new Set(questions.flat().map(({ parts }) => parts[0]?.asked.way));
    expect(waysOf(playAs('expert'))).toContain('typed');
    const helped = waysOf(playAs('expert', { suggestNames: true }));
    expect(helped).toContain('typed-with-suggestions');
    expect(helped).not.toContain('typed');
  });

  it('gives experts no easy round, unless they want to practice anyway', () => {
    const options = { player: createPlayer('expert'), random: seededRandom(1) };
    expect(createRound(easyDeck, options)).toEqual({ questions: [], outgrown: true });
    const anyway = createRound(easyDeck, { ...options, practiceAnyway: true });
    expect(anyway.outgrown).toBe(true);
    expect(anyway.questions).toHaveLength(10);
    expect(anyway.questions.every(({ choices }) => choices.length === 0)).toBe(true);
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
