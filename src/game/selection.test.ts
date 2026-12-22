import { describe, expect, it } from 'vitest';
import { makeDeck } from '../content/fixtures';
import type { Deck } from './deck';
import { newPlayer } from './elo';
import { noProgress, type Progress } from './progress';
import { seededRandom } from './random';
import { selectCards } from './selection';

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

function select(progress: Partial<Progress>, seed: number) {
  return selectCards(deck, { ...noProgress, ...progress }, 10, now, seededRandom(seed));
}

function playerOfSkill(rating: number) {
  return { ...newPlayer, overall: { rating, answers: 50 } };
}

const seeds = Array.from({ length: 50 }, (_, seed) => seed);

describe('selectCards', () => {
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
      const recent = selected.filter(({ source }) => recentPhotos.has(source.photo.id));
      expect(recent.length).toBeLessThanOrEqual(2);
      expect(new Set(selected.map(({ source }) => source)).size).toBe(10);
    }
  });

  it('expects cards to be harder when look-alikes from other flyways are added', () => {
    const [entry] = deck.taxa;
    if (!entry) throw new Error('The deck is empty');
    const visitor = { ...entry.taxon, id: 'visitor' };
    const taxa = deck.taxa.map((other) =>
      other === entry ? { ...entry, taxon: { ...entry.taxon, lookAlikes: ['visitor'] } } : other,
    );
    const chances = (selected: ReturnType<typeof selectCards>) =>
      new Map(selected.map(({ card, chance }) => [card.id, chance]));
    const all = { ...deck, taxa };
    const plain = chances(selectCards(all, noProgress, 10, now, seededRandom(1)));
    const harder = seeds.flatMap((seed) => [
      ...chances(
        selectCards(
          { ...all, distantLookAlikes: [visitor] },
          noProgress,
          10,
          now,
          seededRandom(seed),
        ),
      ),
    ]);
    for (const [id, chance] of harder) {
      const before = plain.get(id);
      const source = deck.photos.find(({ cards }) => cards.some((card) => card.id === id));
      if (before === undefined) continue;
      if (source?.photo.taxon === entry.taxon.id) expect(chance).toBeLessThan(before);
      else expect(chance).toBe(before);
    }
  });
});
