import { describe, expect, it } from 'vitest';
import { chanceOfSuccess, newPlayer, ratingIn, startingRating, updateRatings } from './elo';

const card = { rating: 0, answers: 0 };
const answer = { group: 'diver', correct: true, difficulty: startingRating } as const;

describe('chanceOfSuccess', () => {
  it('is 80% when the difficulty equals the rating, and follows the formula in DESIGN.md', () => {
    expect(chanceOfSuccess(1000, 1000)).toBeCloseTo(0.8);
    expect(chanceOfSuccess(1400, 1000)).toBeCloseTo(4 / 4.1);
    expect(chanceOfSuccess(1000, 1400)).toBeCloseTo(4 / 14);
  });
});

describe('updateRatings', () => {
  it('raises the player and lowers the card after a right answer, and the reverse', () => {
    const right = updateRatings(newPlayer, card, answer);
    expect(right.player.overall.rating).toBeGreaterThan(newPlayer.overall.rating);
    expect(right.card.rating).toBeLessThan(card.rating);
    expect(right.surprise).toBeCloseTo(0.2);

    const wrong = updateRatings(newPlayer, card, { ...answer, correct: false });
    expect(wrong.player.overall.rating).toBeLessThan(newPlayer.overall.rating);
    expect(wrong.card.rating).toBeGreaterThan(card.rating);
    expect(wrong.surprise).toBeCloseTo(-0.8);
  });

  it('changes the rating most in the group that was asked about', () => {
    const dabblers = updateRatings(newPlayer, card, { ...answer, group: 'dabbler' }).player;
    const { player } = updateRatings(dabblers, card, { ...answer, correct: false });
    const change = (group: 'diver' | 'dabbler') =>
      ratingIn(player, group) - ratingIn(dabblers, group);
    expect(change('diver')).toBeLessThan(change('dabbler') - 10);
  });

  it('keeps the overall rating at the average of the groups', () => {
    let player = newPlayer;
    for (const group of ['diver', 'dabbler', 'goose', 'diver', 'diver'] as const) {
      player = updateRatings(player, card, { ...answer, group }).player;
    }
    const groups = (['diver', 'dabbler', 'goose'] as const).map((id) => ratingIn(player, id));
    expect(groups.reduce((sum, rating) => sum + rating) / 3).toBeCloseTo(player.overall.rating);
  });

  it('takes smaller steps as answers accumulate', () => {
    const veteran = { ...newPlayer, overall: { ...newPlayer.overall, answers: 200 } };
    const gain = (player: typeof newPlayer) =>
      updateRatings(player, card, answer).player.overall.rating - player.overall.rating;
    expect(gain(veteran)).toBeLessThan(gain(newPlayer) / 2);
  });

  it('gives more credit for harder questions, and for cards that proved to be harder', () => {
    const gain = (difficulty: number, change = 0) =>
      updateRatings(newPlayer, { ...card, rating: change }, { ...answer, difficulty }).surprise;
    expect(gain(1000)).toBeGreaterThan(gain(800));
    expect(gain(800, 200)).toBeCloseTo(gain(1000));
  });
});
