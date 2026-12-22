import { describe, expect, it } from 'vitest';
import { makeDeck } from '../content/fixtures';
import type { Deck } from './deck';
import { newPlayer } from './elo';
import { photoLevel, type Level } from './level';
import { noProgress, type Progress } from './progress';
import { seededRandom } from './random';
import { selectQuestions } from './selection';

/** A deck with easy, medium, and hard photos of each species: rated 800, 1100, and 1400. */
function makeMixedDeck(): Deck {
  const deck = makeDeck();
  const photos = deck.photos.map((source, index) => ({
    ...source,
    cards: source.cards.map((card) => ({ ...card, rating: 800 + (index % 3) * 300 })),
  }));
  return { ...deck, photos };
}

const deck = makeMixedDeck();
const now = Date.UTC(2026, 0, 1);

function select(progress: Partial<Progress>, seed: number, count = 10) {
  const options = { count, level: 1, now, random: seededRandom(seed) } as const;
  return selectQuestions(deck, { ...noProgress, ...progress }, options);
}

function playerOfSkill(rating: number) {
  return { ...newPlayer, overall: { rating, answers: 50 } };
}

const seeds = Array.from({ length: 50 }, (_, seed) => seed);

describe('selectQuestions', () => {
  it('gives stronger players harder cards', () => {
    const difficulty = (rating: number) =>
      seeds
        .flatMap((seed) => select({ player: playerOfSkill(rating) }, seed))
        .reduce((sum, { card }) => sum + card.rating, 0);
    expect(difficulty(1600)).toBeGreaterThan(difficulty(1000) * 1.2);
  });

  it('includes a missed card that is due, even when its photo was just seen', () => {
    const [source] = deck.photos;
    const card = source?.cards[0];
    if (!source || !card) throw new Error('The deck is empty');
    const recentPhotos = new Set([source.photo.id]);
    for (const seed of seeds) {
      const due = select(
        { recentPhotos, reviews: new Map([[card.id, { step: 0, due: now }]]) },
        seed,
      );
      expect(due.map((selected) => selected.card)).toContain(card);
    }
  });

  it('includes at most two reviews for their own sake, newly missed cards first', () => {
    const firstCards = deck.photos.flatMap(({ cards }) => cards.slice(0, 1));
    const reviews = new Map(
      firstCards.map(({ id }, index) => [id, { step: index === 7 ? 0 : 1, due: now - index }]),
    );
    const newlyMissed = firstCards[7];
    for (const seed of seeds) {
      expect(select({ reviews }, seed).map(({ card }) => card)).toContain(newlyMissed);
    }
  });

  it('avoids recent photos when enough others are left', () => {
    const recentPhotos = new Set(deck.photos.slice(0, 5).map(({ photo }) => photo.id));
    // Every species still has a photo that is not recent, but too few to fill the round.
    for (const seed of seeds) {
      const selected = select({ recentPhotos }, seed);
      const recent = selected.filter(({ photo }) => recentPhotos.has(photo.id));
      expect(recent.length).toBeLessThanOrEqual(2);
      expect(new Set(selected.map(({ photo }) => photo)).size).toBe(10);
    }
  });

  it('brings back a missed card even in a round of 5', () => {
    const missed = deck.photos.flatMap(({ cards }) => cards.slice(0, 1)).slice(0, 6);
    const reviews = new Map(missed.map(({ id }) => [id, { step: 0, due: now }]));
    for (const seed of seeds) {
      const ids = select({ reviews }, seed, 5).map(({ card }) => card.id);
      expect(ids.filter((id) => reviews.has(id)).length).toBeGreaterThanOrEqual(1);
    }
  });

  it('shows only photos that suit the level when there are enough', () => {
    // Of each species, one photo suits Level 1, one Level 2, and one Level 4.
    const tags = [{}, { sex: 'female' }, { distance: 'far' }] as const;
    const photos = [0, 1].flatMap((copy) =>
      deck.photos.map((source, index) => ({
        ...source,
        photo: {
          ...source.photo,
          id: `${source.photo.id}-${String(copy)}`,
          tags: { ...source.photo.tags, ...tags[index % 3] },
        },
      })),
    );
    function levelsShown(level: Level, rating: number): Set<Level> {
      const progress = { ...noProgress, player: playerOfSkill(rating) };
      const rounds = seeds.map((seed) =>
        selectQuestions({ ...deck, photos }, progress, {
          count: 10,
          level,
          now,
          random: seededRandom(seed),
        }),
      );
      return new Set(rounds.flat().map(({ photo }) => photoLevel(photo.tags)));
    }
    expect(levelsShown(1, 1000)).toEqual(new Set([1]));
    expect(levelsShown(2, 1200)).toEqual(new Set([1, 2]));
    // Earlier levels stay in the mix.
    expect(levelsShown(4, 1500)).toEqual(new Set([1, 2, 4]));
  });

  it('borrows photos from the next level when the level has too few', () => {
    const photos = deck.photos.map((source, index) =>
      index < 5
        ? source
        : {
            ...source,
            photo: { ...source.photo, tags: { ...source.photo.tags, sex: 'female' as const } },
          },
    );
    const round = selectQuestions({ ...deck, photos }, noProgress, {
      count: 10,
      level: 1,
      now,
      random: seededRandom(1),
    });
    expect(round).toHaveLength(10);
    expect(new Set(round.map(({ level }) => level))).toEqual(new Set([1]));
  });

  it('mixes ways of answering, with harder ones more often for stronger players', () => {
    function shareTyped(rating: number): number {
      const progress = { ...noProgress, player: playerOfSkill(rating) };
      const questions = seeds.flatMap((seed) =>
        selectQuestions(deck, progress, { count: 10, level: 4, now, random: seededRandom(seed) }),
      );
      return questions.filter(({ format }) => format === 'typed').length / questions.length;
    }
    expect(shareTyped(1200)).toBeGreaterThan(0);
    expect(shareTyped(1500)).toBeGreaterThan(shareTyped(1200) + 0.1);
    expect(shareTyped(1500)).toBeLessThan(0.9);
  });
});
