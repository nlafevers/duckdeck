import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadPreferences, savePreferences } from './saved-preferences';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('saved preferences', () => {
  it('start with rounds of 10 cards, and come back as saved', () => {
    expect(loadPreferences()).toEqual({ roundLength: 10 });
    expect(savePreferences({ roundLength: 20 })).toBe(true);
    expect(loadPreferences()).toEqual({ roundLength: 20 });
  });

  it('go back to the defaults when they make no sense', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    localStorage.setItem('duckdeck.preferences', '{"roundLength":1000}');
    expect(loadPreferences().roundLength).toBe(10);
  });
});
