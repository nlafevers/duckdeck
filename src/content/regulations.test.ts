import { describe, expect, it } from 'vitest';
import { makeFederalRegulations, makeLibrary, makeStateRegulations } from './fixtures';
import { findRegulationProblems, findStatus, isOfficial } from './regulations';
import type { Bag, StateRegulations } from './schema';

const [ducks] = makeStateRegulations().bags as [Bag];

/** The problems of a library whose only state has these changes. */
function problemsWith(overrides: Partial<StateRegulations>): string[] {
  const library = makeLibrary();
  library.regulations.states = [makeStateRegulations(overrides)];
  return findRegulationProblems(library);
}

describe('isOfficial', () => {
  it.each([
    'https://www.maine.gov/rules.pdf',
    'https://www.agfc.com/hunting',
    'https://www.ndow.org/limits.pdf',
    'https://files.dnr.state.mn.us/regs.pdf',
    'https://www.sos.state.co.us/CCR/rule.pdf',
    'https://www.eregulations.com/assets/docs/guides/guide.pdf',
  ])('accepts %s', (url) => {
    expect(isOfficial(url)).toBe(true);
  });

  it.each([
    'https://www.example.com/maine.gov',
    'https://notagfc.com/',
    'https://maine.gov.com/',
    'https://www.eregulations.com/georgia/hunting',
  ])('refuses %s', (url) => {
    expect(isOfficial(url)).toBe(false);
  });
});

describe('findRegulationProblems', () => {
  it('finds nothing wrong with valid rules', () => {
    expect(problemsWith({})).toEqual([]);
  });

  it('reports a source that does not exist, for a bag and for a limit within it', () => {
    const [rule] = ducks.rules;
    if (!rule) throw new Error('The fixture has no rule');
    expect(problemsWith({ bags: [{ ...ducks, sources: ['state-rules', 'rumor'] }] })).toEqual([
      'Regulations of us-xx: source rumor does not exist',
    ]);
    const rules = [{ ...rule, sources: ['rumor'] }];
    expect(problemsWith({ bags: [{ ...ducks, rules }] })).toEqual([
      'Regulations of us-xx: source rumor does not exist',
    ]);
  });

  it('reports a source that is not an official site', () => {
    const sources = makeStateRegulations().sources.map((source) => ({
      ...source,
      url: 'https://hunting-blog.example.com/limits',
    }));
    expect(problemsWith({ sources })).toEqual([
      'Regulations of us-xx: source state-rules is not an official site',
    ]);
  });

  it('reports a bird that is missing, listed twice, or unknown', () => {
    expect(problemsWith({ bags: [{ ...ducks, taxa: ['mottled-duck'], rules: [] }] })).toEqual([
      'Regulations of us-xx: taxon mottled-duck is listed twice',
      'Regulations of us-xx: taxon mallard is missing',
    ]);
    expect(problemsWith({ bags: [{ ...ducks, taxa: ['mallard', 'dodo'] }] })).toEqual([
      'Regulations of us-xx: taxon dodo does not exist',
    ]);
  });

  it('reports a limit that is larger than its bag or about birds outside it', () => {
    const rules = ducks.rules.map((rule) => ({ ...rule, taxa: ['mottled-duck'], limit: 5 }));
    expect(problemsWith({ bags: [{ ...ducks, rules }] })).toEqual([
      'Regulations of us-xx: "Hen Mallards" has taxon mottled-duck, which is not in ducks',
      'Regulations of us-xx: "Hen Mallards" allows more than ducks as a whole',
    ]);
  });

  it('reports a region that is not a state, and a state with two files', () => {
    expect(problemsWith({ region: 'east' })).toEqual([
      'Regulations of east: the state does not exist',
    ]);
    const library = makeLibrary();
    library.regulations.states.push(makeStateRegulations());
    expect(findRegulationProblems(library)).toEqual(['Regulations: us-xx has more than one file']);
  });
});

describe('findStatus', () => {
  const federal = makeFederalRegulations();
  const statusIn = (state: StateRegulations, taxon = 'mallard') =>
    findStatus(taxon, state, federal)?.status;

  it('is huntable without a limit of its own, and restricted with one or with a permit', () => {
    expect(statusIn(makeStateRegulations({ bags: [{ ...ducks, rules: [] }] }))).toBe('huntable');
    expect(statusIn(makeStateRegulations())).toBe('restricted');
    const permit: Bag = { ...ducks, permit: true, rules: [] };
    expect(statusIn(makeStateRegulations({ bags: [permit] }))).toBe('restricted');
  });

  it('is huntable when every species in the bag has the same limit', () => {
    const rules = ducks.rules.map(({ label, taxa, limit, sources }) => {
      return { label, taxa, limit, sources, eachSpecies: true as const };
    });
    expect(statusIn(makeStateRegulations({ bags: [{ ...ducks, rules }] }))).toBe('huntable');
  });

  it('is what the entry says for a bird in no bag', () => {
    expect(statusIn(makeStateRegulations(), 'mottled-duck')).toBe('protected');
    expect(statusIn(makeStateRegulations(), 'dodo')).toBeUndefined();
  });

  it('names the sources', () => {
    const status = findStatus('mallard', makeStateRegulations(), federal);
    expect(status?.sources.map(({ url }) => url)).toEqual(['https://wildlife.example.gov/rules']);
  });
});
