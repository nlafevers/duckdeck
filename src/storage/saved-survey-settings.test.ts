import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSurvey } from '../game/survey';
import { loadSurveySettings, saveSurveySettings } from './saved-survey-settings';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('the saved setup of a survey', () => {
  it('starts with the default, and comes back as saved', () => {
    expect(loadSurveySettings()).toEqual(defaultSurvey);
    const chosen = { length: 20, photoTime: 2, naming: 'typed', sexes: true } as const;
    expect(saveSurveySettings(chosen)).toBe(true);
    expect(loadSurveySettings()).toEqual(chosen);
  });

  it('goes back to the default when it makes no sense', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    localStorage.setItem('duckdeck.survey', '{"length":7}');
    expect(loadSurveySettings()).toEqual(defaultSurvey);
  });
});
