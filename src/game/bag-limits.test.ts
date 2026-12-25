import { describe, expect, it } from 'vitest';
import { makeStateRegulations, makeTaxon } from '../content/fixtures';
import { collection } from '../packs/collection';
import { federalRegulations, stateRegulations } from '../packs/regulations';
import {
  addRule,
  confirmTable,
  emptyTable,
  fillTable,
  hasNewerLimits,
  hasOwnMergansers,
  isConfirmable,
  isPastSeason,
  removeRule,
  setBagLimit,
  setRuleLimit,
  switchMergansers,
  type BagLimits,
} from './bag-limits';

const now = new Date('2026-12-25T12:00:00Z');
const state = makeStateRegulations();
const neverLegal = new Set(federalRegulations.noBag.flatMap(({ taxa }) => taxa));
const empty = emptyTable('us-ny', collection, neverLegal);

function bagOf({ bags }: BagLimits, id: string) {
  const bag = bags.find((entry) => entry.id === id);
  if (!bag) throw new Error(`There is no bag ${id}`);
  return bag;
}

describe('fillTable', () => {
  it('has the numbers of the state and still has to be confirmed', () => {
    const table = fillTable(state);
    expect(table).toMatchObject({
      region: 'us-xx',
      stored: { season: '2026-27', checked: '2026-09-15' },
      confirmed: null,
    });
    expect(bagOf(table, 'ducks')).toMatchObject({
      limit: 4,
      rules: [{ label: 'Hen Mallards', hensOnly: true, limit: 2 }],
    });
  });
});

describe('emptyTable', () => {
  it('has a place for every bird that some state may open, and no limits', () => {
    const birds = empty.bags.flatMap(({ taxa }) => taxa);
    const expected = collection.map(({ id }) => id).filter((id) => !neverLegal.has(id));
    expect(birds.toSorted()).toEqual(expected.toSorted());
    expect(empty.bags.every(({ limit, rules }) => limit === null && rules.length === 0)).toBe(true);
  });

  it('has every bird that a stored state puts in a bag', () => {
    const birds = empty.bags.flatMap(({ taxa }) => taxa);
    for (const { bags } of stateRegulations) {
      expect(birds).toEqual(expect.arrayContaining(bags.flatMap(({ taxa }) => taxa)));
    }
  });
});

describe('changing the table', () => {
  const confirmed = confirmTable(fillTable(state), now);

  it('takes back the confirmation', () => {
    expect(confirmed.confirmed).toBe(now.toISOString());
    const total = setBagLimit(confirmed, 'ducks', 6);
    expect(bagOf(total, 'ducks').limit).toBe(6);
    expect(total.confirmed).toBeNull();
    const hens = setRuleLimit(confirmed, 'ducks', 'Hen Mallards', 1);
    expect(bagOf(hens, 'ducks').rules[0]?.limit).toBe(1);
    expect(hens.confirmed).toBeNull();
  });

  it('adds a limit for a bird, and changes the one it already has', () => {
    const mallard = makeTaxon('mallard', { commonName: 'Mallard' });
    const added = addRule(confirmed, mallard, false, 3);
    expect(bagOf(added, 'ducks').rules).toMatchObject([
      { label: 'Hen Mallards', limit: 2 },
      { label: 'Mallard', taxa: ['mallard'], limit: 3, added: true },
    ]);
    const changed = addRule(added, mallard, true, 0);
    expect(bagOf(changed, 'ducks').rules.map(({ limit }) => limit)).toEqual([0, 3]);
  });

  it('removes only limits that the player added', () => {
    const added = addRule(confirmed, makeTaxon('mallard'), false, 3);
    expect(bagOf(removeRule(added, 'ducks', 'mallard'), 'ducks').rules).toHaveLength(1);
    expect(bagOf(removeRule(added, 'ducks', 'Hen Mallards'), 'ducks').rules).toHaveLength(2);
  });
});

describe('switchMergansers', () => {
  it('counts mergansers as ducks and back, with the limits for them', () => {
    const hooded = makeTaxon('hooded-merganser');
    const joined = switchMergansers(addRule(empty, hooded, false, 2));
    expect(hasOwnMergansers(joined)).toBe(false);
    expect(bagOf(joined, 'ducks').taxa).toContain('hooded-merganser');
    expect(bagOf(joined, 'ducks').rules).toMatchObject([{ limit: 2 }]);

    const apart = switchMergansers(joined);
    expect(apart.bags.map(({ id }) => id)).toEqual(empty.bags.map(({ id }) => id));
    expect(bagOf(apart, 'ducks')).toEqual(bagOf(empty, 'ducks'));
    expect(bagOf(apart, 'mergansers').rules).toMatchObject([{ limit: 2 }]);
  });
});

describe('confirmTable', () => {
  it('needs a limit of at least one bird', () => {
    expect(confirmTable(empty, now).confirmed).toBeNull();
    expect(isConfirmable(setBagLimit(empty, 'ducks', 0))).toBe(false);
    const filled = setBagLimit(empty, 'ducks', 6);
    expect(confirmTable(filled, now).confirmed).toBe(now.toISOString());
  });
});

describe('stored limits', () => {
  it('are out of date from September 1 after the season', () => {
    expect(isPastSeason('2026-27', new Date(2027, 7, 31))).toBe(false);
    expect(isPastSeason('2026-27', new Date(2027, 8, 1))).toBe(true);
  });

  it('are offered again after they were checked again', () => {
    const table = fillTable(state);
    expect(hasNewerLimits(table, state)).toBe(false);
    expect(hasNewerLimits(table, { ...state, checked: '2026-10-01' })).toBe(true);
    expect(hasNewerLimits({ ...table, stored: null }, state)).toBe(true);
  });
});
