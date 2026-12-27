import type { Mode } from './attempt';

/** What the app calls each mode (D-053). */
export const modeNames: Record<Mode, string> = {
  learning: 'Learning Mode',
  'id-challenge': 'ID Challenge Mode',
  'hunt-challenge': 'Hunt Challenge Mode',
  'survey-challenge': 'Survey Challenge Mode',
};
