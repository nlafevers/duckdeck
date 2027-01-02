import { describe, expect, it } from 'vitest';
import { collection } from '../packs/collection';
import { federalRegulations, regions, stateRegulations } from '../packs/regulations';
import { confirmTable, fillTable, isUnchanged, setBagLimit } from '../bag-limits/bag-limits';
import { defaultHunt } from './hunt';
import { measureHunts } from './hunt-awards';
import type { SavedHunt } from './hunt-log';

const places = {
  states: stateRegulations,
  closed: federalRegulations.noBag,
  regions,
  birds: collection,
};

/** The latest hunt starts last. */
let minutes = 0;

/** A perfect hunt for ducks in Maine, where a full bag is 6. */
function makeHunt(overrides: Partial<SavedHunt> = {}): SavedHunt {
  const { bags, ...options } = defaultHunt;
  const limit = overrides.limit ?? 6;
  const startedAt = new Date(Date.UTC(2026, 11, 30, 0, minutes++)).toISOString();
  return {
    formatVersion: 1,
    id: crypto.randomUUID(),
    player: crypto.randomUUID(),
    region: 'us-me',
    season: '2026-27',
    bags,
    ...options,
    limit,
    value: 7.2,
    shown: 9,
    legal: limit,
    taken: limit,
    misnamed: 0,
    badShots: 0,
    score: 7.2,
    end: 'full-bag',
    startedAt,
    updatedAt: startedAt,
    appVersion: '1.0.0',
    engineVersion: 3,
    ...overrides,
  };
}

function earn(hunts: SavedHunt[], earlier: string[] = []): string[] {
  const { badges } = measureHunts(hunts, places, earlier);
  return badges.filter(({ earned }) => earned).map(({ id }) => id);
}

const streakOf = (hunts: SavedHunt[]) => measureHunts(hunts, places, []).streak;

/** The total of one bag in a state. */
function limitOf(region: string, bagId: string): number {
  const state = stateRegulations.find((other) => other.region === region);
  const limit = state?.bags.find(({ id }) => id === bagId)?.limit;
  if (limit === undefined) throw new Error(`No ${bagId} in ${region}`);
  return limit;
}

describe('badges for hunts', () => {
  it('come with a perfect hunt, for the state’s flyway and the kind of bird', () => {
    expect(earn([makeHunt()])).toEqual([
      'hunt/perfect',
      'hunt/flyway/atlantic-flyway',
      'hunt/birds/ducks',
    ]);
  });

  it('take a full bag without a bad shot', () => {
    expect(earn([makeHunt({ badShots: 1 })])).toEqual([]);
    expect(earn([makeHunt({ taken: 5, end: 'last-bird' })])).toEqual([]);
    expect(earn([makeHunt({ taken: 5, end: null })])).toEqual([]);
  });

  it('are not all lost when a legal bird got away or had a wrong name', () => {
    const clean = ['hunt/flyway/atlantic-flyway', 'hunt/birds/ducks'];
    expect(earn([makeHunt({ legal: 7 })])).toEqual(clean);
    expect(earn([makeHunt({ misnamed: 1 })])).toEqual(clean);
  });

  it('can be earned for every flyway', () => {
    const flyways = regions.filter(({ kind }) => kind === 'flyway');
    for (const { id } of flyways) {
      const state = stateRegulations.find(({ region }) =>
        regions.some((other) => other.id === region && other.parents.some((p) => p.region === id)),
      );
      const region = state?.region ?? '';
      expect(earn([makeHunt({ region, limit: limitOf(region, 'ducks') })]), id).toContain(
        `hunt/flyway/${id}`,
      );
    }
    expect(flyways).toHaveLength(4);
  });

  it.each([
    ['ducks', 'us-me', 'ducks'],
    ['mergansers', 'us-me', 'ducks'],
    ['light-geese', 'us-me', 'geese'],
    ['coots', 'us-me', 'coots'],
    ['snipe', 'us-me', 'snipe'],
    ['woodcock', 'us-me', 'woodcock'],
    ['cranes', 'us-al', 'cranes'],
    ['sora-virginia-rails', 'us-me', 'rails'],
  ])('for %s in %s count as %s', (bag, region, kind) => {
    const hunt = makeHunt({ region, bags: [bag], limit: limitOf(region, bag) });
    expect(earn([hunt]).filter((id) => id.startsWith('hunt/birds/'))).toEqual([
      `hunt/birds/${kind}`,
    ]);
  });

  it('count every kind of bird in a mixed bag', () => {
    const state = stateRegulations.find(({ bags }) =>
      bags.some(({ id, limit }) => id === 'swans' && limit < 3),
    );
    const region = state?.region ?? '';
    const swans = limitOf(region, 'swans');
    // A single swan is too few birds for a badge, but it counts next to the ducks.
    expect(earn([makeHunt({ region, bags: ['swans'], limit: swans })])).toEqual([]);
    const mixed = makeHunt({
      region,
      bags: ['ducks', 'swans'],
      limit: swans + limitOf(region, 'ducks'),
    });
    expect(earn([mixed])).toEqual(expect.arrayContaining(['hunt/birds/ducks', 'hunt/birds/swans']));
  });

  it('need the limits of the state as they are', () => {
    // The player changed the limits, or entered all of them.
    expect(earn([makeHunt({ season: null })])).toEqual([]);
    expect(earn([makeHunt({ region: 'elsewhere', season: null })])).toEqual([]);
    // Older hunts name the season although the limit was changed.
    expect(earn([makeHunt({ limit: 3 })])).toEqual([]);
    expect(earn([makeHunt({ season: '2025-26' })])).toEqual([]);
  });

  it('are kept once earned, and show the best try until then', () => {
    expect(earn([], ['hunt/perfect'])).toEqual(['hunt/perfect']);
    const tries = [
      makeHunt({ taken: 3, end: 'last-bird' }),
      makeHunt({ taken: 2, end: 'went-home' }),
      makeHunt({ taken: 5, badShots: 1, end: 'last-bird' }),
    ];
    const { badges } = measureHunts(tries, places, []);
    expect(badges.find(({ id }) => id === 'hunt/flyway/atlantic-flyway')).toMatchObject({
      earned: false,
      best: 0.5,
    });
    expect(badges.find(({ id }) => id === 'hunt/flyway/pacific-flyway')).toMatchObject({ best: 0 });
  });
});

describe('the streak for hunts', () => {
  const clean = () => makeHunt({ taken: 3, end: 'went-home' });
  const bad = () => makeHunt({ badShots: 1 });

  it('starts and grows with hunts without a bad shot, also with changed limits', () => {
    expect(streakOf([])).toEqual({ current: 0, longest: 0 });
    expect(streakOf([clean()])).toEqual({ current: 1, longest: 1 });
    expect(streakOf([clean(), makeHunt({ season: null })])).toEqual({ current: 2, longest: 2 });
  });

  it('ends with a bad shot, and the longest one is kept', () => {
    expect(streakOf([clean(), clean(), bad()])).toEqual({ current: 0, longest: 2 });
    expect(streakOf([clean(), clean(), bad(), clean()])).toEqual({ current: 1, longest: 2 });
  });

  it('neither grows nor ends when hardly anything was shot', () => {
    expect(streakOf([clean(), makeHunt({ taken: 2, end: null })])).toMatchObject({ current: 1 });
  });

  it('goes by when the hunts began, not by when they arrived from another device', () => {
    const [first, second, third] = [clean(), bad(), clean()];
    expect(streakOf([third, first, second])).toEqual({ current: 1, longest: 1 });
  });
});

describe('a table of bag limits', () => {
  it('counts as the state’s own only while no number is changed', () => {
    for (const state of stateRegulations) {
      const table = confirmTable(fillTable(state), new Date());
      // As it comes back from storage.
      const saved = JSON.parse(JSON.stringify(table)) as typeof table;
      expect(isUnchanged(saved, state), state.region).toBe(true);
      const [bag] = state.bags;
      if (!bag) throw new Error('The state has no bags');
      expect(isUnchanged(setBagLimit(saved, bag.id, bag.limit + 1), state)).toBe(false);
      expect(isUnchanged(setBagLimit(saved, bag.id, bag.limit), state)).toBe(true);
    }
  });
});
