import { formatTable, type Row } from '../../src/content/table';
import {
  changeSkill,
  checkLabels,
  mixWaysOfAsking,
  practiceDaily,
  reviewPhotos,
  reviewYearly,
  settlePhotos,
  settleSkill,
} from '../../src/engine/scenarios';

/*
 * Prints how the engine handles simulated players, next to the results of the earlier simulations
 * that D-037 to D-040 were based on. It takes about half a minute.
 */

const percent = (share: number) => `${(share * 100).toFixed(0)}%`;
const steps = (value: number) => (Math.round(value * 100) / 100 + 0).toFixed(2);
const points = (value: number) => value.toFixed(0);

function print(title: string, header: string[], rows: Row[]): void {
  console.log(`\n## ${title}\n\n${formatTable(header, rows)}`);
}

console.log('# Simulated players');

const kinds = ['beginner', 'average', 'expert', 'guesser'] as const;
const practice = kinds.map((kind) => ({ kind, ...practiceDaily(kind) }));
const earlier = {
  beginner: { right: 'about 77%', points: '8 to 10' },
  average: { right: '80% to 86%', points: '12 to 23' },
  expert: { right: '91% to 97%', points: '22 to 44' },
  guesser: { right: '-', points: '3 to 4' },
};

print(
  'Right answers when practicing daily (target: 80%, D-039)',
  ['Player', 'Rounds 1-3', '4-10', '11-30', '31-60', 'Expected', 'Earlier simulation'],
  practice.map(({ kind, right, expected }) => [
    kind,
    ...right.map(percent),
    percent(expected),
    earlier[kind].right,
  ]),
);
print(
  'After ten months without practice (D-038)',
  ['Player', 'First round', 'Second round', 'Earlier simulation'],
  practice
    .filter(({ kind }) => kind !== 'guesser')
    .map(({ kind, afterBreak }) => [
      kind,
      ...afterBreak.map(percent),
      kind === 'average' ? '73%, then 77%' : '-',
    ]),
);
print(
  'Reviews, and players who have outgrown learning mode (rounds 31-60)',
  ['Player', 'Reviewed birds named right', 'Rounds after outgrowing it'],
  practice.map(({ kind, reviewsRight, outgrown }) => [
    kind,
    Number.isNaN(reviewsRight) ? '-' : percent(reviewsRight),
    percent(outgrown),
  ]),
);
print(
  'Points per round of up to 10 cards (D-040)',
  ['Player', 'Rounds 1-3', 'Rounds 31-60', 'If always "I don\'t know"', 'Earlier simulation'],
  practice.map(({ kind, points: earned, pointsForUnknown }) => [
    kind,
    ...earned.map(points),
    points(pointsForUnknown),
    earlier[kind].points,
  ]),
);
print(
  "When an average player's skill suddenly changes",
  ['Change', 'Right in the first two rounds', 'Right in rounds 6-10'],
  [-1, 1].map((change) => {
    const { firstTwo, sixthToTenth } = changeSkill(change);
    return [
      `${change > 0 ? '+' : ''}${String(change)} step`,
      percent(firstTwo),
      percent(sixthToTenth),
    ];
  }),
);
print(
  'How far off the estimate of a new player is, in steps',
  ['Answers', 'Typical error', 'Earlier simulation'],
  settleSkill().map(({ answers, error }) => [
    answers,
    steps(error),
    { 10: '1.2', 20: '0.9', 30: '0.8', 50: '0.6', 100: '0.4' }[answers] ?? '-',
  ]),
);

const settled = [
  { views: 'the same for every bird', ...settlePhotos(0, [30, 100, 250]) },
  { views: 'worse for some birds', ...settlePhotos(0.6, [30, 100, 250]) },
];
print(
  'How far off photos are, in steps (earlier: 0.73 at 30 first answers, 0.50 at 120; D-037)',
  ['Views are', 'First answers per photo', 'Typical error'],
  settled.flatMap(({ views, fromTags, afterAnswers }): Row[] => [
    [views, '0 (tags only)', steps(fromTags)],
    ...afterAnswers.map(({ answersPerPhoto, error }) => [
      views,
      answersPerPhoto.toFixed(0),
      steps(error),
    ]),
  ]),
);

const yearly = reviewYearly();
print(
  'Players who review the same photos for five years (D-037)',
  ['', 'In steps'],
  [
    ['Average change of the photos', steps(yearly.averageChange)],
    ['Typical error before', steps(yearly.errorBefore)],
    ['Typical error after', steps(yearly.errorAfter)],
    ['Typical error after, if every answer counted', steps(yearly.errorCountingAll)],
  ],
);

const { unfairness, typing } = mixWaysOfAsking();
print(
  'Half of the photos are mostly typed, and half are mostly picked from choices',
  ['', 'In steps'],
  [
    ['How much typing really adds', steps(typing.real)],
    ['First guess', steps(typing.firstGuess)],
    ['Worked out from answers', steps(typing.fitted)],
    ['Photos rated harder only because they were typed', steps(unfairness)],
  ],
);
print(
  'Wrong labels',
  ['First answers per photo', 'Wrong labels found', 'Good labels flagged'],
  checkLabels([15, 30, 60, 150]).map((result) => [
    result.answersPerPhoto.toFixed(0),
    `${String(result.found)} of ${String(result.wrongLabels)}`,
    `${String(result.falseAlarms)} of ${String(result.goodLabels)}`,
  ]),
);

const reviews = reviewPhotos([5, 10, 20, 40]);
print(
  'Uncertain photos that players name',
  ['Players', 'Right labels confirmed', 'Wrong labels confirmed'],
  [5, 10, 20, 40].map((count, index) => {
    const result = reviews[index];
    return [
      count,
      `${String(result?.confirmedRight)} of ${String(result?.rightLabels)}`,
      `${String(result?.confirmedWrong)} of ${String(result?.wrongLabels)}`,
    ];
  }),
);
