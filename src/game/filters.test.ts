import { describe, expect, it } from 'vitest';
import { makePlayableManifest } from '../content/fixtures';
import { listFilterOptions, resolveFilters } from './filters';

const options = listFilterOptions([makePlayableManifest()]);

describe('listFilterOptions', () => {
  it('lists flyways, but not the states in them, and packs', () => {
    expect(options.flyways.map(({ id }) => id)).toEqual(['east', 'west']);
    expect(options.packs.map(({ id }) => id)).toEqual(['test-pack']);
  });
});

describe('resolveFilters', () => {
  it('selects everything when nothing was saved', () => {
    expect(resolveFilters(options, null)).toEqual({
      flyways: ['east', 'west'],
      packs: ['test-pack'],
      distantLookAlikes: false,
    });
  });

  it('keeps saved choices, and drops ones that no longer exist', () => {
    const saved = { flyways: ['west', 'gone'], packs: ['test-pack'], distantLookAlikes: true };
    expect(resolveFilters(options, saved)).toEqual({ ...saved, flyways: ['west'] });
  });

  it('selects everything again when no saved choice exists any more', () => {
    const saved = { flyways: ['east'], packs: ['old-pack'], distantLookAlikes: false };
    expect(resolveFilters(options, saved)).toEqual({ ...saved, packs: ['test-pack'] });
  });
});
