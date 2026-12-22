import { describe, expect, it } from 'vitest';
import { day } from './fixtures';
import { practice, recall, shareLeft, type Memory } from './memory';

/** Practices once now, and again after each wait. */
function practiceAfter(waits: readonly number[], remembered = true): Memory {
  let now = 0;
  let memory = practice(undefined, recall(undefined, now), true, now);
  for (const wait of waits) {
    now += wait * day;
    memory = practice(memory, recall(memory, now), remembered, now);
  }
  return memory;
}

describe('recall', () => {
  it('fades by half after each half-life', () => {
    const memory = practiceAfter([]);
    const { halfLife, strength } = memory;
    expect(recall(memory, halfLife * day).value).toBeCloseTo(strength.value / 2);
    expect(recall(memory, 2 * halfLife * day).value).toBeCloseTo(strength.value / 4);
  });

  it('knows nothing about a bird that was never practiced', () => {
    expect(recall(undefined, 0)).toEqual({ value: 0, variance: 1 });
  });
});

describe('practice', () => {
  it('lasts longer after each successful review', () => {
    expect(practiceAfter([2]).halfLife).toBeCloseTo(4);
    expect(practiceAfter([2, 4]).halfLife).toBeCloseTo(8);
    expect(practiceAfter([2, 4, 8, 16, 32, 64, 128, 256, 512]).halfLife).toBe(400);
  });

  it('gains nothing from cramming', () => {
    expect(practiceAfter([0, 0, 0, 0]).halfLife).toBe(practiceAfter([]).halfLife);
  });

  it('fades faster after a miss', () => {
    expect(practiceAfter([2], false).halfLife).toBeLessThan(practiceAfter([]).halfLife);
  });

  it('adds strength, up to a limit', () => {
    const [once, twice, often] = [[], [1], Array.from({ length: 30 }, () => 1)].map(
      (waits) => practiceAfter(waits).strength.value,
    );
    expect(twice).toBeGreaterThan(once ?? 0);
    expect(often).toBeLessThanOrEqual(4);
  });
});

describe('shareLeft', () => {
  it('does not grow when a clock is set back', () => {
    expect(shareLeft(practiceAfter([2]), 0)).toBe(1);
  });
});
