import { describe, expect, it } from 'vitest';
import { averageCard } from '../engine/first-guesses';
import { levelOf } from './levels';

describe('levelOf', () => {
  it('measures from the easiest view, so that moving zero changes no level', () => {
    expect(levelOf(1.1 - averageCard)).toBe('easy');
    expect(levelOf(1.2 - averageCard)).toBe('medium');
    expect(levelOf(2.6 - averageCard)).toBe('medium');
    expect(levelOf(2.7 - averageCard)).toBe('hard');
  });

  it('is not thrown off by inexact sums', () => {
    expect(levelOf(0.4 + 0.2 + 0.6 - averageCard)).toBe('medium');
    expect(levelOf(1.3 + 0.8 + 0.6 - averageCard)).toBe('hard');
  });
});
