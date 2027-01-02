import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadFilters, saveFilters } from './saved-filters';

const filters = { flyways: ['west'], packs: ['test-pack'], distantLookAlikes: true };

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('saved filters', () => {
  it('come back as they were saved', () => {
    expect(loadFilters()).toBeNull();
    expect(saveFilters(filters)).toBe(true);
    expect(loadFilters()).toEqual(filters);
  });

  it('are ignored when they cannot be read', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    localStorage.setItem('duckdeck.filters', '{"flyways":"west"}');
    expect(loadFilters()).toBeNull();
  });

  it('report when the browser does not allow saving', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });
    expect(saveFilters(filters)).toBe(false);
  });
});
