import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultHunt } from '../game/hunt';
import { loadHuntSettings, saveHuntSettings } from './saved-hunt-settings';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('the saved setup of a hunt', () => {
  it('starts with the default, and comes back as saved', () => {
    expect(loadHuntSettings()).toEqual(defaultHunt);
    const chosen = {
      bags: ['ducks', 'coots'],
      length: 10,
      photoTime: 2,
      decisionTime: 5,
      showBag: false,
      naming: 'typed',
      strictNaming: true,
      strict: true,
      badShotCost: 3,
    } as const;
    expect(saveHuntSettings({ ...chosen, bags: [...chosen.bags] })).toBe(true);
    expect(loadHuntSettings()).toEqual(chosen);
  });

  it('goes back to the default when it makes no sense', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    localStorage.setItem('duckdeck.hunt', '{"bags":[],"badShotCost":9}');
    expect(loadHuntSettings()).toEqual(defaultHunt);
  });
});
