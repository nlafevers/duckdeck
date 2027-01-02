import { describe, expect, it } from 'vitest';
import { makeTaxon } from '../content/fixtures';
import { collection } from '../packs/collection';
import { federalRegulations, stateRegulations } from '../packs/regulations';
import type { TableBag } from '../bag-limits/bag-limits';
import {
  countLimit,
  findViolation,
  hasHenLimit,
  isBagFull,
  type HuntedBird,
  type HuntRules,
} from './hunt-judge';

const ducks: TableBag = {
  id: 'ducks',
  name: 'Ducks',
  taxa: ['mallard', 'gadwall', 'redhead', 'canvasback', 'long-tailed-duck'],
  limit: 6,
  rules: [
    { label: 'Mallards', taxa: ['mallard'], limit: 4 },
    { label: 'Hen Mallards', taxa: ['mallard'], hensOnly: true, limit: 2 },
    { label: 'Any one species', taxa: ['redhead', 'canvasback'], eachSpecies: true, limit: 1 },
    { label: 'Long-tailed Ducks', taxa: ['long-tailed-duck'], limit: null },
  ],
};
const coots: TableBag = { id: 'coots', name: 'Coots', taxa: ['coot'], limit: null, rules: [] };
const rules: HuntRules = {
  bags: [ducks, coots],
  closed: [{ taxa: ['harlequin-duck'], reason: 'Maine has a closed season for it.' }],
};

const drake = (taxon: string): HuntedBird => ({ taxon, isHen: false });
const hen = (taxon: string): HuntedBird => ({ taxon, isHen: true });
const times = (count: number, bird: HuntedBird) => Array.from({ length: count }, () => bird);

describe('judging a bird', () => {
  it('allows a bird while its limits have room', () => {
    expect(findViolation(rules, [], drake('mallard'))).toBeNull();
    expect(findViolation(rules, times(3, drake('mallard')), hen('mallard'))).toBeNull();
    expect(findViolation(rules, times(5, drake('gadwall')), drake('gadwall'))).toBeNull();
  });

  it('refuses birds without a season, and says why', () => {
    expect(findViolation(rules, [], drake('harlequin-duck'))).toEqual({
      kind: 'closed',
      reason: 'Maine has a closed season for it.',
    });
    expect(findViolation(rules, [], drake('unheard-of'))).toEqual({ kind: 'closed', reason: null });
    expect(findViolation(rules, [], drake('coot'))).toEqual({ kind: 'no-limit', bag: 'Coots' });
  });

  it('refuses every duck once the bag is full', () => {
    expect(findViolation(rules, times(6, drake('gadwall')), drake('mallard'))).toEqual({
      kind: 'full',
      bag: 'Ducks',
      rule: null,
      limit: 6,
    });
  });

  it('counts hens apart from drakes', () => {
    const taken = times(2, hen('mallard'));
    expect(findViolation(rules, taken, hen('mallard'))).toMatchObject({
      kind: 'full',
      rule: 'Hen Mallards',
      limit: 2,
    });
    expect(findViolation(rules, taken, drake('mallard'))).toBeNull();
    // Drakes and hens count toward the limit of the species together.
    const four = [...taken, ...times(2, drake('mallard'))];
    expect(findViolation(rules, four, drake('mallard'))).toMatchObject({ rule: 'Mallards' });
  });

  it('gives each species its own room when the limit is for any one of them', () => {
    expect(findViolation(rules, [drake('redhead')], drake('canvasback'))).toBeNull();
    expect(findViolation(rules, [drake('redhead')], drake('redhead'))).toMatchObject({
      rule: 'Any one species',
    });
  });

  it('ignores a limit that the player left empty', () => {
    const taken = times(5, drake('long-tailed-duck'));
    expect(findViolation(rules, taken, drake('long-tailed-duck'))).toBeNull();
  });

  it('knows which birds have a limit for hens', () => {
    expect(hasHenLimit(rules, 'mallard')).toBe(true);
    expect(hasHenLimit(rules, 'gadwall')).toBe(false);
  });
});

describe('the limit of a day', () => {
  const taxa = (...ids: string[]) => ids.map((id) => makeTaxon(id));

  it('is the total of the bag when enough kinds of birds are around', () => {
    expect(countLimit(rules, taxa('mallard', 'gadwall', 'redhead'))).toBe(6);
  });

  it('is lower when the birds that are around have limits of their own', () => {
    expect(countLimit(rules, taxa('mallard', 'redhead'))).toBe(5);
    expect(countLimit(rules, taxa('redhead', 'canvasback', 'harlequin-duck'))).toBe(2);
  });

  it('is reached when no bird is legal anymore', () => {
    const around = taxa('mallard', 'redhead');
    const almost = [...times(4, drake('mallard'))];
    expect(isBagFull(rules, almost, around)).toBe(false);
    expect(isBagFull(rules, [...almost, drake('redhead')], around)).toBe(true);
  });

  it('is the stored total of every bag in every state', () => {
    for (const { region, bags, noBag } of stateRegulations) {
      const closed = [...noBag, ...federalRegulations.noBag];
      for (const bag of bags) {
        const own = collection.filter(({ id }) => bag.taxa.includes(id));
        expect(countLimit({ bags, closed }, own), `${region}: ${bag.name}`).toBe(bag.limit);
      }
    }
  });
});
