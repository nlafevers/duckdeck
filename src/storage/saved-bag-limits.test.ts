import { afterEach, describe, expect, it, vi } from 'vitest';
import { addRule, confirmTable, fillTable } from '../game/bag-limits';
import { collection } from '../packs/collection';
import { stateRegulations } from '../packs/regulations';
import { loadBagLimits, saveBagLimits } from './saved-bag-limits';

const nothing = { region: null, tables: [] };

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('the saved bag limits', () => {
  it('start with nothing, and come back as saved for every state', () => {
    expect(loadBagLimits()).toEqual(nothing);
    const mallard = collection.find(({ id }) => id === 'mallard');
    if (!mallard) throw new Error('The Mallard is missing');
    const tables = stateRegulations.map((state) =>
      confirmTable(addRule(fillTable(state), mallard, true, 0), new Date()),
    );
    const saved = { region: 'us-me', tables };
    expect(saveBagLimits(saved)).toBe(true);
    expect(loadBagLimits()).toEqual(saved);
  });

  it('go back to nothing when they make no sense', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    localStorage.setItem('duckdeck.bag-limits', '{"region":"us-me","tables":[{"bags":1}]}');
    expect(loadBagLimits()).toEqual(nothing);
  });
});
