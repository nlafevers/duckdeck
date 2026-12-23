import { describe, expect, it } from 'vitest';
import { traits } from '../content/traits';
import { seededRandom } from '../game/random';
import { day } from './fixtures';
import type { LearningDeck } from './learning-deck';
import { planLearningRound, targetChance, type LearningRound } from './learning-round';
import { practice, recall } from './memory';
import { createPlayer, type Player } from './player';
import { makeWorld, mean, range } from './simulation';

const { deck } = makeWorld(seededRandom(1));
const now = 1000 * day;

/** A player whose skill is certain, and who practiced some birds this many days ago. */
function makePlayer(skill: number, birds: LearningDeck = [], daysAgo = 0): Player {
  const player = createPlayer();
  player.skill.overall = { value: skill, variance: 0.1 };
  const then = now - daysAgo * day;
  for (const { taxon } of birds) {
    player.birds.set(taxon.id, practice(undefined, recall(undefined, then), true, then));
  }
  return player;
}

function plan(player: Player, { count = 10, seed = 1, from = deck } = {}): LearningRound {
  return planLearningRound(from, player, { count, now, random: seededRandom(seed) });
}

const reasonsOf = (round: LearningRound, reason: string) =>
  round.questions.filter((question) => question.reason === reason);
const chancesOf = ({ questions }: LearningRound) =>
  questions.map(({ parts }) => mean(parts.map(({ chance }) => chance)));

describe('planLearningRound', () => {
  it.each([5, 10, 20])('fills a round of %i cards with different photos', (count) => {
    const { questions } = plan(makePlayer(2), { count });
    expect(new Set(questions.map(({ card }) => card.photo)).size).toBe(count);
  });

  it('shows a species at most twice, and never twice in a row', () => {
    for (const seed of range(0, 100)) {
      const ids = plan(makePlayer(2), { seed }).questions.map(({ card }) => card.taxon.id);
      for (const id of ids) expect(ids.filter((other) => other === id).length).toBeLessThan(3);
      expect(ids.some((id, index) => id === ids[index + 1])).toBe(false);
    }
  });

  it('aims for 80% right, with easier and harder questions', () => {
    const chances = range(0, 30).map((seed) => chancesOf(plan(makePlayer(2), { seed })));
    expect(Math.abs(mean(chances.flat()) - targetChance)).toBeLessThan(0.03);
    expect(mean(chances.map((round) => Math.max(...round) - Math.min(...round)))).toBeGreaterThan(
      0.25,
    );
  });

  it('brings back birds missed in a challenge, even when the player has outgrown them', () => {
    const player = makePlayer(12, deck);
    expect(plan(player).questions).toEqual([]);
    const missed = deck.slice(0, 2).map(({ taxon }) => taxon.id);
    for (const id of missed) player.toReview.add(id);
    const round = plan(player);
    expect(round.outgrown).toBe(true);
    expect(round.questions.map(({ card, reason }) => [card.taxon.id, reason]).sort()).toEqual(
      missed.map((id) => [id, 'review']).sort(),
    );
  });

  it('brings back birds before they are forgotten', () => {
    const known = deck.slice(0, 4);
    const ids = known.map(({ taxon }) => taxon.id).sort();
    const reviewsAfter = (days: number) =>
      reasonsOf(plan(makePlayer(0, known, days)), 'review').map(({ card }) => card.taxon.id);
    expect(reviewsAfter(0)).toEqual([]);
    expect(reviewsAfter(5).sort()).toEqual(ids);
  });

  it('adds one or two new birds, and none while many are due', () => {
    const newBirds = (known: number, daysAgo: number, count = 10) =>
      reasonsOf(plan(makePlayer(-1, deck.slice(0, known), daysAgo), { count }), 'new').length;
    expect(newBirds(20, 0)).toBe(2);
    expect(newBirds(20, 0, 5)).toBe(1);
    expect(newBirds(20, 0, 20)).toBe(2);
    expect(newBirds(20, 10)).toBe(0);
  });

  it('does not treat birds as new when skill alone is enough to name them', () => {
    expect(reasonsOf(plan(makePlayer(4)), 'new').length).toBeLessThan(
      reasonsOf(plan(makePlayer(-1)), 'new').length,
    );
  });

  it('starts beginners with the name alone and unlike choices', () => {
    const { questions } = plan(makePlayer(-1));
    const names = questions.map(({ parts }) => parts[0]?.asked);
    expect(names.filter((asked) => asked?.way === 'unlike').length).toBeGreaterThan(5);
    for (const { parts } of questions) {
      if (parts.length > 1) expect(parts[0]?.chance).toBeGreaterThanOrEqual(targetChance);
    }
  });

  it('gives experts typed names', () => {
    const ways = plan(makePlayer(5)).questions.map(({ parts }) => parts[0]?.asked.way);
    expect(ways.filter((way) => way === 'typed').length).toBeGreaterThan(5);
  });

  it('avoids photos from the last 20 answers', () => {
    const player = makePlayer(2);
    const recent = deck.map(({ cards }) => cards[0]?.card.photo ?? '').slice(0, 20);
    for (const photo of recent) {
      player.photos.set(photo, practice(undefined, recall(undefined, now), true, now));
    }
    for (const seed of range(0, 10)) {
      const photos = plan(player, { seed }).questions.map(({ card }) => card.photo);
      expect(photos.filter((photo) => recent.includes(photo))).toEqual([]);
    }
  });

  it('draws common birds more often than rare ones', () => {
    const known = makePlayer(3, deck);
    const weights = range(0, 60).flatMap((seed) =>
      plan(known, { seed }).questions.map(
        ({ card }) => deck.find(({ taxon }) => taxon.id === card.taxon.id)?.weight,
      ),
    );
    const perBird = (weight: number) =>
      weights.filter((other) => other === weight).length /
      deck.filter((bird) => bird.weight === weight).length;
    expect(perBird(4) / perBird(1)).toBeGreaterThan(2);
  });

  it('tells players who know even the hardest cards that they have outgrown the mode', () => {
    expect(plan(makePlayer(2)).outgrown).toBe(false);
    expect(plan(makePlayer(12))).toEqual({ outgrown: true, questions: [] });
  });

  it('only reviews once the player has outgrown the mode', () => {
    // Most birds are known for good, and three were forgotten.
    const player = makePlayer(0, deck);
    for (const trait of traits) player.skill.subjects.set(trait, { value: 12, variance: 0.1 });
    for (const { taxon } of deck.slice(3)) {
      player.birds.set(taxon.id, {
        strength: { value: 12, variance: 0.25 },
        halfLife: 400,
        practicedAt: now,
      });
    }
    for (const { taxon } of deck.slice(0, 3)) {
      player.birds.set(taxon.id, {
        strength: { value: 2, variance: 0.25 },
        halfLife: 2,
        practicedAt: now - 10 * day,
      });
    }
    const round = plan(player);
    expect(round.outgrown).toBe(true);
    expect(round.questions.map(({ reason }) => reason)).toEqual(['review', 'review', 'review']);
  });

  it('repeats birds when the deck is small, and stops when it runs out of photos', () => {
    const small = deck.slice(0, 2);
    expect(plan(makePlayer(1), { from: small }).questions).toHaveLength(10);
    expect(plan(makePlayer(1), { from: deck.slice(0, 1), count: 20 }).questions).toHaveLength(12);
  });
});
