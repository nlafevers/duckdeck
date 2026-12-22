import { describe, expect, it } from 'vitest';
import { chanceOfSuccess, newPlayer, skillIn, updateRatings } from './elo';

const card = { rating: 1000, answers: 0 };
const answer = { group: 'diver', correct: true, formatDifficulty: 0 } as const;

describe('chanceOfSuccess', () => {
  it('is even when skill and difficulty match, and follows the formula in DESIGN.md', () => {
    expect(chanceOfSuccess(1000, 1000)).toBe(0.5);
    expect(chanceOfSuccess(1400, 1000)).toBeCloseTo(10 / 11);
    expect(chanceOfSuccess(1000, 1400)).toBeCloseTo(1 / 11);
  });
});

describe('updateRatings', () => {
  it('raises the player and lowers the card after a right answer, and the reverse', () => {
    const right = updateRatings(newPlayer, card, answer);
    expect(right.player.overall.rating).toBeGreaterThan(newPlayer.overall.rating);
    expect(right.card.rating).toBeLessThan(card.rating);

    const wrong = updateRatings(newPlayer, card, { ...answer, correct: false });
    expect(wrong.player.overall.rating).toBeLessThan(newPlayer.overall.rating);
    expect(wrong.card.rating).toBeGreaterThan(card.rating);
  });

  it('changes the skill most in the group that was asked about', () => {
    const { player } = updateRatings(newPlayer, card, { ...answer, correct: false });
    expect(skillIn(player, 'diver')).toBeLessThan(skillIn(player, 'dabbler'));
  });

  it('takes smaller steps as answers accumulate', () => {
    const veteran = { ...newPlayer, overall: { ...newPlayer.overall, answers: 200 } };
    const gain = (player: typeof newPlayer) =>
      updateRatings(player, card, answer).player.overall.rating - player.overall.rating;
    expect(gain(veteran)).toBeLessThan(gain(newPlayer) / 2);
  });

  it('gives more credit when the answer format is harder', () => {
    const plain = updateRatings(newPlayer, card, answer);
    const hard = updateRatings(newPlayer, card, { ...answer, formatDifficulty: 75 });
    expect(hard.player.overall.rating).toBeGreaterThan(plain.player.overall.rating);
  });
});
