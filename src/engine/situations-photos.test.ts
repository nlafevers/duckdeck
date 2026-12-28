import { describe, expect, it } from 'vitest';
import {
  checkLabels,
  fitCommunity,
  makeCommunity,
  mixWaysOfAsking,
  rateAll,
  reviewPhotos,
  reviewYearly,
  settlePhotos,
  shareAnswers,
} from './scenarios';
import { countAnswers } from './shared-answers';
import { ask, makeSimulatedPlayer, mean, playRounds, range } from './simulation';

/*
 * Situations from DESIGN.md §4.8 that are about many players and the same photos. A change to the
 * engine must keep passing them. `npm run engine:report` prints the numbers.
 */

const timeout = 60_000;

describe('players who review the same photos every year', () => {
  const result = reviewYearly(40);

  it('do not make the photos look easier', () => {
    expect(Math.abs(result.averageChange)).toBeLessThan(0.05);
    expect(result.typicalChange).toBeLessThan(0.4);
    expect(result.errorAfter).toBeLessThan(result.errorBefore);
  });

  it('would, if their repeat answers counted', () => {
    expect(result.errorCountingAll).toBeGreaterThan(1.5 * result.errorAfter);
  });
});

it('tells a hard photo from a hard way of asking', () => {
  const { unfairness, typing } = mixWaysOfAsking();
  expect(Math.abs(unfairness)).toBeLessThan(0.15);
  expect(Math.abs(typing.fitted - typing.real)).toBeLessThan(0.2);
  expect(Math.abs(typing.firstGuess - typing.real)).toBeGreaterThan(0.5);
});

it.each([
  ['', 0],
  [', even when some views hurt some birds more than others', 0.6],
])(
  'settles photos as answers come in%s',
  (_, viewByBird) => {
    const { fromTags, afterAnswers } = settlePhotos(viewByBird, [30, 100]);
    const [few, many] = afterAnswers.map(({ error }) => error);
    expect(few).toBeLessThan(fromTags);
    expect(many).toBeLessThan(few ?? 0);
    expect(many).toBeLessThan(0.6);
  },
  timeout,
);

describe('answers that say nothing about a photo', () => {
  const community = makeCommunity({ seed: 31, players: 30, rounds: 8 });
  const { world, players, random, cards } = community;
  const before = rateAll(community, fitCommunity(community));

  /** How much photos change when these players join, or play on. */
  function changesWith(joined: typeof players): number[] {
    const after = rateAll(community, fitCommunity({ ...community, players: joined }));
    return after.map((value, index) => value - (before[index] ?? 0));
  }

  it('from players whose skill is not known yet, do not move it', () => {
    const newcomers = range(0, 20).map((index) => {
      const player = makeSimulatedPlayer(0.7, { id: `new-${String(index)}` });
      playRounds(world, player, [0, 1], { random });
      return player;
    });
    expect(changesWith([...players, ...newcomers])).toEqual(world.cards.map(() => 0));

    // Once their skill is known, their earlier first answers count too.
    for (const player of newcomers) playRounds(world, player, [2], { random });
    const [newcomer] = shareAnswers(newcomers);
    expect(newcomer && countAnswers([newcomer], cards).length).toBeGreaterThanOrEqual(30);
  });

  it('from challenges, do not move it', () => {
    const asked = {
      subject: 'species',
      way: 'typed',
      limits: { answerMs: 30_000, photoMs: null },
    } as const;
    const parts = [{ asked, choiceCount: 0, difficulty: 0, chance: 0 }];
    const challenged = players.map((player) => {
      const copy = {
        ...player,
        answers: [...player.answers],
        known: structuredClone(player.known),
      };
      for (const card of world.cards) {
        ask(world, copy, { card, parts }, { random, now: 1e10, mode: 'challenge' });
      }
      return copy;
    });
    expect(changesWith(challenged)).toEqual(world.cards.map(() => 0));

    // The players have now seen every photo, so later answers in learning mode do not count.
    for (const player of challenged) playRounds(world, player, [200, 201], { random });
    const count = (group: typeof players) => countAnswers(shareAnswers(group), cards).length;
    expect(count(challenged)).toBe(count(players));
  });

  it('from players who have seen the photo before, do not move it', () => {
    const everything = players.map((player) => {
      const copy = {
        ...player,
        answers: [...player.answers],
        known: structuredClone(player.known),
      };
      // The player answers every photo again that they have seen in learning mode.
      const asked = { subject: 'species', way: 'typed' } as const;
      const parts = [{ asked, choiceCount: 0, difficulty: 0, chance: 0 }];
      for (const card of world.cards.filter(({ photo }) => player.known.photos.has(photo))) {
        ask(world, copy, { card, parts }, { random, now: 1e10 });
      }
      return copy;
    });
    const count = (group: typeof players) => countAnswers(shareAnswers(group), cards).length;
    expect(count(everything)).toBe(count(players));
    // Skills are known a little better now, which changes how the counted answers are read.
    const changes = changesWith(everything);
    expect(Math.abs(mean(changes))).toBeLessThan(0.02);
    expect(Math.max(...changes.map(Math.abs))).toBeLessThan(0.3);
  });
});

it('flags photos with the wrong label, and hardly any others', () => {
  const [result] = checkLabels([60]);
  expect(result?.found).toBe(result?.wrongLabels);
  expect(result?.falseAlarms).toBeLessThanOrEqual(1);
});

it('confirms most right labels of uncertain photos with 20 players, and no wrong one', () => {
  const [result] = reviewPhotos([20]);
  expect(result?.confirmedRight).toBeGreaterThan(0.85 * (result?.rightLabels ?? 0));
  expect(result?.confirmedWrong).toBe(0);
});
