import { describe, expect, it } from 'vitest';
import { findCeilingProblems } from './ceilings';
import { makeLibrary, makeStateRegulations } from './fixtures';
import type { Bag, Ceiling } from './schema';

const [ducks] = makeStateRegulations().bags as [Bag];
const sources = ['federal-rules'];
const mallards: Ceiling = { label: 'Mallards', taxa: ['mallard'], limit: 4, sources };

/** The problems of a state in the eastern flyway with these bags. */
function problemsWith(bags: Bag[], ceilings: Ceiling[], season = '2026-27'): string[] {
  const library = makeLibrary();
  library.regulations.states = [makeStateRegulations({ bags })];
  library.regulations.ceilings = [
    { region: 'east', season, checked: '2026-09-15', sources: [], ceilings },
  ];
  return findCeilingProblems(library);
}

describe('findCeilingProblems', () => {
  it('accepts limits up to the federal one', () => {
    expect(problemsWith([ducks], [mallards])).toEqual([]);
    expect(problemsWith([{ ...ducks, limit: 3 }], [mallards])).toEqual([]);
  });

  it('refuses a limit above the federal one', () => {
    expect(problemsWith([{ ...ducks, limit: 5 }], [mallards])).toEqual([
      'Regulations of us-xx: allow 5 of "Mallards", but the federal limit is 4',
    ]);
  });

  it('tells limits on hens from limits on all birds', () => {
    const hens: Ceiling = { ...mallards, label: 'Hen Mallards', hensOnly: true, limit: 1 };
    expect(problemsWith([ducks], [mallards, hens])).toEqual([
      'Regulations of us-xx: allow 2 of "Hen Mallards", but the federal limit is 1',
    ]);
    // Without a limit on hens, all of the Mallards could be hens.
    expect(problemsWith([{ ...ducks, rules: [] }], [mallards, { ...hens, limit: 3 }])).toEqual([
      'Regulations of us-xx: allow 4 of "Hen Mallards", but the federal limit is 3',
    ]);
  });

  it('adds up birds that share a federal limit but not a bag', () => {
    const scaup: Ceiling = {
      label: 'Scaup',
      taxa: ['greater-scaup', 'lesser-scaup'],
      limit: 2,
      sources,
    };
    const bagOf = (id: string, limit: number): Bag => {
      return { ...ducks, id, taxa: [id], limit, rules: [] };
    };
    expect(problemsWith([bagOf('greater-scaup', 1), bagOf('lesser-scaup', 1)], [scaup])).toEqual(
      [],
    );
    expect(problemsWith([bagOf('greater-scaup', 1), bagOf('lesser-scaup', 2)], [scaup])).toEqual([
      'Regulations of us-xx: allow 3 of "Scaup", but the federal limit is 2',
    ]);
  });

  it('counts a limit for each species once for every one of them', () => {
    const both = ['greater-scaup', 'lesser-scaup'];
    const each = { label: 'Each', taxa: both, eachSpecies: true as const, limit: 2, sources };
    const bag: Bag = { ...ducks, taxa: both, limit: 6, rules: [each] };
    expect(problemsWith([bag], [{ label: 'Scaup', taxa: both, limit: 3, sources }])).toEqual([
      'Regulations of us-xx: allow 4 of "Scaup", but the federal limit is 3',
    ]);
  });

  it('refuses a bird without a federal season in the state', () => {
    const problem = 'Regulations of us-xx: have a limit for mallard, but no federal season for it';
    expect(problemsWith([ducks], [{ ...mallards, taxa: ['redhead'] }])).toEqual([problem]);
    expect(problemsWith([ducks], [{ ...mallards, states: ['west'] }])).toEqual([problem]);
    expect(problemsWith([ducks], [{ ...mallards, states: ['us-xx'] }])).toEqual([]);
  });

  it('compares a state with federal limits of its own only with those', () => {
    const limitsOf = (region: string, limit: number) => {
      const ceilings = [{ ...mallards, limit }];
      return { region, season: '2026-27', checked: '2026-09-15', sources: [], ceilings };
    };
    const library = makeLibrary();
    library.regulations.states = [makeStateRegulations({ bags: [ducks] })];
    library.regulations.ceilings = [limitsOf('east', 1), limitsOf('us-xx', 4)];
    expect(findCeilingProblems(library)).toEqual([]);
    library.regulations.ceilings = [limitsOf('east', 4), limitsOf('us-xx', 3)];
    expect(findCeilingProblems(library)).toEqual([
      'Regulations of us-xx: allow 4 of "Mallards", but the federal limit is 3',
    ]);
  });

  it('refuses to compare two seasons, and reports a region that does not exist', () => {
    expect(problemsWith([ducks], [mallards], '2027-28')).toEqual([
      'Regulations of us-xx: are for 2026-27, but the federal limits of east are for 2027-28',
    ]);
    expect(problemsWith([ducks], [mallards, { ...mallards, states: ['us-yy'] }])).toEqual([
      'Federal limits of east: the region us-yy does not exist',
    ]);
  });
});
