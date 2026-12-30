import { sumCounts, type CountKind, type Counts } from '../game/survey-score';

const singular: Record<CountKind, string> = { birds: 'bird', drakes: 'drake', hens: 'hen' };

/** Numbers of birds, such as "3 drakes, 1 hen" or "none". */
export function describeCounts(counts: Counts): string {
  if (sumCounts(counts) === 0) return 'none';
  return (['birds', 'drakes', 'hens'] as const)
    .flatMap((kind) => {
      const count = counts[kind];
      return count ? [`${String(count)} ${count === 1 ? singular[kind] : kind}`] : [];
    })
    .join(', ');
}

/** What the streak of this mode counts. */
export const surveyStreakName = 'Surveys in a row with every species right';
