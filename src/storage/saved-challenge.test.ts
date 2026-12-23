import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultChallenge } from '../game/challenge';
import { loadChallenge, saveChallenge } from './saved-challenge';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('the saved challenge', () => {
  it('starts with the default, and comes back as saved', () => {
    expect(loadChallenge()).toEqual(defaultChallenge);
    const chosen = {
      birds: 'scaup',
      naming: 'sex',
      answerBy: 'typed',
      answerTime: 20,
      photoTime: 2,
    } as const;
    expect(saveChallenge(chosen)).toBe(true);
    expect(loadChallenge()).toEqual(chosen);
  });

  it('goes back to the default when it makes no sense', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    localStorage.setItem('duckdeck.challenge', '{"birds":"scaup","photoTime":7}');
    expect(loadChallenge()).toEqual(defaultChallenge);
  });
});
