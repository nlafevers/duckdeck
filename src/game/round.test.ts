import { describe, expect, it } from 'vitest';
import { makePlayableManifest } from '../content/fixtures';
import { createRound, isCorrect } from './round';
import type { Random } from './shuffle';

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

const manifest = makePlayableManifest();
const rounds = Array.from({ length: 300 }, (_, seed) => createRound(manifest, seededRandom(seed)));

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

  it('shows a species at most twice in a round when the pack allows it', () => {
    for (const round of rounds) {
      for (const { id } of manifest.taxa) {
        expect(round.filter(({ taxon }) => taxon.id === id).length).toBeLessThanOrEqual(2);
      }
    }
  });

  it('puts the right answer in every position, and uses every photo and crop', () => {
    const questions = rounds.flat();
    const positions = new Set(questions.map(({ taxon, choices }) => choices.indexOf(taxon)));
    expect(positions).toEqual(new Set([0, 1, 2, 3]));
    expect(new Set(questions.map(({ card }) => card.id)).size).toBe(manifest.cards.length);
  });

  it('repeats a species more often when the pack is small', () => {
    const taxa = ['mallard', 'redhead', 'bufflehead', 'ruddy-duck'];
    const photos = manifest.photos.filter(({ taxon }) => taxa.includes(taxon));
    expect(createRound({ ...manifest, photos })).toHaveLength(10);
  });

  it('refuses a pack with too few photos', () => {
    const photos = manifest.photos.slice(0, 9);
    expect(() => createRound({ ...manifest, photos })).toThrow('A round needs 10 photos');
  });

  it('refuses a pack with too few species groups', () => {
    const taxa = manifest.taxa.map((taxon) => ({ ...taxon, group: 'dabbler' as const }));
    expect(() => createRound({ ...manifest, taxa })).toThrow('too few species from other groups');
  });
});

describe('isCorrect', () => {
  it('compares the answer with the species on the card', () => {
    const [question] = createRound(manifest);
    if (!question) throw new Error('The round is empty');
    for (const answer of question.choices) {
      expect(isCorrect({ question, answer })).toBe(answer === question.taxon);
    }
  });
});
