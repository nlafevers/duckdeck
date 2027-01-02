import {
  measureBadge,
  measureStreak,
  sortByStart,
  type ModeAwards,
  type StreakResult,
} from '../progress/mode-awards';
import { surveyLengths } from './survey';
import type { SavedSurvey } from './survey-log';
import { closeness, sumCounts } from './survey-score';

/* The badges and the streak of Survey Challenge Mode (DESIGN.md §2.7, D-116). */

/** A report about fewer photos counts for nothing, because it would be too easy. */
export const fewestPhotos = surveyLengths[0];

/** How right a report was, from 0 to 1. Only one without a mistake is 1. */
function rightness({ species }: SavedSurvey): number {
  const total = species.reduce((sum, { seen, reported }) => sum + closeness(seen, reported), 0);
  return species.length === 0 ? 0 : total / species.length;
}

/** Whether any species in it was counted by drakes and hens. */
function countsSexes({ species }: SavedSurvey): boolean {
  return species.some(({ seen }) => seen.drakes !== undefined || seen.hens !== undefined);
}

/** Every species has to be found, and none made up. The numbers do not matter. */
function judge({ species, shown }: SavedSurvey): StreakResult {
  const found = species.every(
    ({ seen, reported }) => sumCounts(seen) > 0 && sumCounts(reported) > 0,
  );
  if (!found) return 'ends';
  return shown >= fewestPhotos ? 'extends' : null;
}

/** @param earlier The IDs of the badges that the player has already. */
export function measureSurveys(
  surveys: readonly SavedSurvey[],
  earlier: readonly string[],
): ModeAwards {
  const counted = surveys.filter(({ shown }) => shown >= fewestPhotos);
  return {
    badges: [
      ...surveyLengths.map((length) =>
        measureBadge(
          {
            id: `survey/perfect-${String(length)}`,
            name: `Perfect report, ${String(length)} photos`,
          },
          counted.filter(({ shown }) => shown >= length).map(rightness),
          earlier,
        ),
      ),
      measureBadge(
        { id: 'survey/typed', name: 'Perfect report, typed names' },
        counted.filter(({ naming }) => naming === 'typed').map(rightness),
        earlier,
      ),
      measureBadge(
        { id: 'survey/sexes', name: 'Perfect report, drakes and hens' },
        counted.filter(countsSexes).map(rightness),
        earlier,
      ),
    ],
    streak: measureStreak(sortByStart(surveys).map(judge)),
  };
}
