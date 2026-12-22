import { describe, expect, it } from 'vitest';
import { correct, weigh } from './estimate';

describe('weigh', () => {
  it('pushes harder the more surprising the answer is', () => {
    expect(weigh(3, 0, false).push).toBeLessThan(weigh(0, 0, false).push);
    expect(weigh(-3, 0, true).push).toBeGreaterThan(weigh(0, 0, true).push);
  });

  it('learns less from a right answer that may have been a lucky guess', () => {
    expect(weigh(-3, 0.25, true).push).toBeLessThan(weigh(-3, 0, true).push);
    expect(weigh(-20, 0.25, true).push).toBeCloseTo(0);
  });

  it('pushes as hard after a wrong pick as after "I don\'t know"', () => {
    expect(weigh(1, 0.25, false).push).toBeCloseTo(weigh(1, 0, false).push);
  });

  it('stays finite when something nearly impossible happens', () => {
    expect(Number.isFinite(weigh(60, 0, false).push)).toBe(true);
    expect(Number.isFinite(weigh(-60, 0, true).push)).toBe(true);
  });
});

describe('correct', () => {
  it('moves the least certain estimate the most, and makes it more certain', () => {
    const newPlayer = { value: 0, variance: 4 };
    const settledPhoto = { value: 0, variance: 0.1 };
    const evidence = weigh(0, 0, true);
    const player = correct(newPlayer, evidence, 4.1);
    const photo = correct(settledPhoto, evidence, 4.1);
    expect(player.value / photo.value).toBeCloseTo(40);
    expect(player.variance).toBeLessThan(3.5);
    expect(photo.variance).toBeLessThan(0.1);
  });
});
