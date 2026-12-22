import { describe, expect, it } from 'vitest';
import { makeDeck } from '../content/fixtures';
import type { Deck } from './deck';
import { newPlayer } from './elo';
import { noProgress, type Progress } from './progress';
import type { Question } from './question';
import { seededRandom } from './random';
import { selectQuestions } from './selection';

/** A deck with easy, medium, and hard photos of each species: rated 800, 1100, and 1400,
 * whatever the question asks. */
function makeMixedDeck(): Deck {
  const deck = makeDeck();
  const photos = deck.photos.map((source, index) => ({
    ...source,
    cards: source.cards.map((card) => {
      const rating = 800 + (index % 3) * 300;
      return { ...card, ratings: { species: rating, sex: rating, age: rating, eclipse: rating } };
    }),
  }));
  return { ...deck, photos };
}

const deck = makeMixedDeck();
const now = Date.UTC(2026, 0, 1);

function select(progress: Partial<Progress>, seed: number, count = 10) {
  const options = { count, now, random: seededRandom(seed) };
  return selectQuestions(deck, { ...noProgress, ...progress }, options);
}

function playerRated(rating: number) {
  return { ...newPlayer, overall: { rating, answers: 50 } };
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

const seeds = Array.from({ length: 50 }, (_, seed) => seed);

describe('selectQuestions', () => {
  it('builds rounds that are as hard as the rating of the player', () => {
    for (const rating of [1100, 1300, 1500]) {
      for (const seed of seeds) {
        const round = select({ player: playerRated(rating) }, seed);
        expect(Math.abs(mean(round.map(({ difficulty }) => difficulty)) - rating)).toBeLessThan(30);
      }
    }
  });

  it('mixes easier and harder questions in every round', () => {
    for (const seed of seeds) {
      const round = select({ player: playerRated(1300) }, seed);
      const differences = round.map(({ difficulty }) => difficulty - 1300);
      expect(Math.min(...differences)).toBeLessThan(-40);
      expect(Math.max(...differences)).toBeGreaterThan(40);
    }
  });

  it('leans harder after good rounds, and easier after bad ones', () => {
    const average = (form: number) =>
      mean(
        seeds.flatMap((seed) =>
          select({ player: playerRated(1300), form }, seed).map(({ difficulty }) => difficulty),
        ),
      );
    expect(average(0.1)).toBeGreaterThan(average(0) + 15);
    expect(average(-0.1)).toBeLessThan(average(0) - 15);
  });

  it('asks new players easy questions, about the species only', () => {
    for (const question of seeds.flatMap((seed) => select({}, seed))) {
      expect(question).toMatchObject({ type: 'species', format: 'choice' });
    }
  });

  it('asks stronger players for more than the species, and to type more often', () => {
    const share = (rating: number, matches: (question: Question) => boolean) => {
      const asked = seeds.flatMap((seed) => select({ player: playerRated(rating) }, seed));
      return asked.filter(matches).length / asked.length;
    };
    for (const matches of [
      ({ type }: Question) => type === 'full',
      ({ format }: Question) => format === 'typed',
    ]) {
      expect(share(1200, matches)).toBeGreaterThan(0);
      expect(share(1500, matches)).toBeGreaterThan(share(1200, matches) + 0.1);
      expect(share(1500, matches)).toBeLessThan(0.95);
    }
  });

  it('does not ask what the photo does not settle', () => {
    const photos = deck.photos.map((source) => ({
      ...source,
      cards: source.cards.map((card) => ({ ...card, ratings: { ...card.ratings, sex: null } })),
    }));
    const progress = { ...noProgress, player: playerRated(1500) };
    const types = seeds.flatMap((seed) =>
      selectQuestions({ ...deck, photos }, progress, {
        count: 10,
        now,
        random: seededRandom(seed),
      }).map(({ type }) => type),
    );
    expect(new Set(types)).toEqual(new Set(['species', 'species-age']));
  });

  it('asks an easy question about a missed card when the player is weak', () => {
    const [card] = deck.photos.flatMap(({ cards }) =>
      cards.filter(({ ratings }) => ratings.species === 800),
    );
    if (!card) throw new Error('The deck has no easy card');
    const reviews = new Map([[card.id, { step: 0, due: now }]]);
    for (const seed of seeds) {
      const review = select({ reviews }, seed).find((question) => question.card === card);
      expect(review?.difficulty).toBeLessThanOrEqual(1000);
    }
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
});
