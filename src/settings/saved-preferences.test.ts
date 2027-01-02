import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultPreferences, loadPreferences, savePreferences } from './saved-preferences';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('saved preferences', () => {
  it('start with the defaults, and come back as saved', () => {
    expect(loadPreferences()).toEqual(defaultPreferences);
    const chosen = {
      roundLength: 20,
      startingLevel: 'expert',
      suggestNames: true,
      showRewards: false,
      onlyDownloaded: true,
    } as const;
    expect(savePreferences(chosen)).toBe(true);
    expect(loadPreferences()).toEqual(chosen);
  });

  it('keep what an earlier version saved', () => {
    localStorage.setItem('duckdeck.preferences', '{"roundLength":5}');
    expect(loadPreferences()).toEqual({ ...defaultPreferences, roundLength: 5 });
  });

  it('go back to the defaults when they make no sense', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    localStorage.setItem('duckdeck.preferences', '{"roundLength":1000}');
    expect(loadPreferences().roundLength).toBe(10);
  });
});
