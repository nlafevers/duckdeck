import { drawNormal, seededRandom, type Random } from '../game/random';
import type { AnsweredPart } from './answer';
import {
  noCorrections,
  rateDifficulty,
  rateQuestion,
  type Corrections,
  type EngineCard,
  type SpeciesWay,
} from './difficulty';
import { fitDifficulty } from './fit';
import { day } from './fixtures';
import { findSuspectLabels } from './labels';
import type { StartingLevel } from './player';
import { countAnswers, type CountedPart, type PlayerAnswers } from './shared-answers';
import {
  ask,
  makeSimulatedPlayer,
  makeWorld,
  mean,
  playRounds,
  range,
  typicalError,
  type PlayedRound,
  type SimulatedPlayer,
  type World,
} from './simulation';
import { countVotes, labelTrust } from './votes';

/*
 * The situations that the engine must handle (DESIGN.md §4.8), played by simulated players.
 * situations-learning.test.ts and situations-photos.test.ts check the results, and
 * `npm run engine:report` prints them. Seeds are fixed, so the results only change when the engine or
 * the simulation does.
 */

type Kind = StartingLevel | 'guesser';

/** In steps above the easiest view of a bird. */
const realSkill: Record<Kind, number> = { beginner: 0.7, average: 3.7, expert: 6.7, guesser: 3.7 };

/** Days until a player comes back after ten months. */
const longBreak = 300;
const dailyRounds = 60;

interface Practice {
  /** The share of right answers in rounds 1 to 3, 4 to 10, 11 to 30, and 31 to 60. */
  right: [number, number, number, number];
  /** The share of right answers in all rounds after the first 10. */
  settled: number;
  /** What the engine expected in rounds 31 to 60. */
  expected: number;
  /** The first and second round after ten months without practice. */
  afterBreak: [number, number];
  /** Points per round in rounds 1 to 3 and 31 to 60, and what "I don't know" would have earned. */
  points: [number, number];
  pointsForUnknown: number;
  /** How far the engine's estimate of skill is above the real one, after 60 rounds. */
  skillError: number;
  /** The share of birds due for review that were named right, after the first five rounds. */
  reviewsRight: number;
  /** The share of the last 30 daily rounds in which the player had outgrown learning mode. */
  outgrown: number;
}

/** Players who practice daily for two months, stay away for ten, and come back. */
export function practiceDaily(kind: Kind, players = 24): Practice {
  const all = range(0, players).map((index) => {
    const random = seededRandom(100 + index);
    const world = makeWorld(random);
    const player = makeSimulatedPlayer(realSkill[kind] + drawNormal(random) * 0.5, {
      level: kind === 'guesser' ? 'average' : kind,
      guesses: kind === 'guesser',
    });
    const daily = playRounds(world, player, range(0, dailyRounds), { random });
    const skillError = player.known.skill.overall.value - player.skill;
    const back = dailyRounds - 1 + longBreak;
    const later = playRounds(world, player, [back, back + 1], { random });
    return { rounds: [...daily, ...later], skillError };
  });

  /** The average over some rounds. Empty rounds do not count. */
  function average(from: number, to: number, read: (round: PlayedRound) => number): number {
    const rounds = all.flatMap((player) => player.rounds.slice(from, to));
    return mean(rounds.filter(({ answers }) => answers.length > 0).map(read));
  }
  const right = (from: number, to: number) => average(from, to, (round) => round.right);
  const total = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0);
  const points = ({ answers }: PlayedRound) => total(answers.map((answer) => answer.points));
  const reviews = all
    .flatMap(({ rounds }) => rounds.slice(5, dailyRounds))
    .flatMap(({ round, answers }) =>
      answers.filter((_, index) => round.questions[index]?.reason === 'review'),
    );
  return {
    right: [right(0, 3), right(3, 10), right(10, 30), right(30, 60)],
    settled: right(10, 60),
    expected: average(30, 60, (round) => round.expected),
    afterBreak: [right(60, 61), right(61, 62)],
    points: [average(0, 3, points), average(30, 60, points)],
    pointsForUnknown: average(30, 60, ({ answers }) =>
      total(answers.map((answer) => answer.pointsForUnknown)),
    ),
    skillError: mean(all.map((player) => player.skillError)),
    reviewsRight: mean(reviews.map(({ answer }) => Number(answer.parts[0]?.right))),
    outgrown: mean(
      all.flatMap(({ rounds }) => rounds.slice(30, 60)).map(({ round }) => Number(round.outgrown)),
    ),
  };
}

/** The share of right answers around a sudden change of an average player's skill. */
export function changeSkill(steps: number, players = 60) {
  const all = range(0, players).map((index) => {
    const random = seededRandom(300 + index);
    const world = makeWorld(random);
    const player = makeSimulatedPlayer(realSkill.average, { level: 'average' });
    playRounds(world, player, range(0, 20), { random });
    player.skill += steps;
    return playRounds(world, player, range(20, 35), { random }).map(({ right }) => right);
  });
  // Players who have outgrown learning mode can get empty rounds.
  const right = (from: number, to: number) =>
    mean(all.flatMap((rounds) => rounds.slice(from, to)).filter((share) => !Number.isNaN(share)));
  return { firstTwo: right(0, 2), sixthToTenth: right(5, 10) };
}

/** How far estimates of skill are off after a number of answers, for all kinds of players. */
export function settleSkill(players = 60): { answers: number; error: number }[] {
  const checks = [1, 2, 3, 5, 10];
  const all = range(0, players).map((index) => {
    const random = seededRandom(500 + index);
    const world = makeWorld(random);
    // These players did not answer the starting question.
    const player = makeSimulatedPlayer(realSkill.average + drawNormal(random) * 1.5);
    return range(1, 11).map((round) => {
      playRounds(world, player, [round], { random });
      return player.known.skill.overall.value - player.skill;
    });
  });
  return checks.map((rounds) => ({
    answers: rounds * 10,
    error: typicalError(all.map((errors) => errors[rounds - 1] ?? 0)),
  }));
}

/* From here on, many players answer questions about the same photos. */

export interface Community {
  world: World;
  players: SimulatedPlayer[];
  random: Random;
  cards: ReadonlyMap<string, EngineCard>;
}

interface CommunityOptions {
  seed: number;
  players: number;
  rounds: number;
  viewByBird?: number;
  photoMemory?: number;
  /** How many photos have the label of a look-alike. */
  mislabeled?: number;
}

/** Players of different skill who all practice with the same 120 photos. */
export function makeCommunity(options: CommunityOptions): Community {
  const { seed, players: count, rounds, viewByBird = 0, photoMemory = 2, mislabeled = 0 } = options;
  const random = seededRandom(seed);
  const world = makeWorld(random, { species: 20, photosPerSpecies: 6, viewByBird });
  for (const index of range(0, mislabeled)) {
    const card = world.cards[index * 11];
    const real = world.taxa.find(({ taxon }) => taxon.id === card?.taxon.lookAlikes[0]);
    if (card && real) world.mislabeled.set(card.photo, real.taxon);
  }
  const players = range(0, count).map((index) => {
    const player = makeSimulatedPlayer(realSkill.average + drawNormal(random) * 1.4, {
      id: String(index),
      level: 'average',
      photoMemory,
    });
    playRounds(world, player, range(0, rounds), { random });
    return player;
  });
  return { world, players, random, cards: new Map(world.cards.map((card) => [card.id, card])) };
}

export function shareAnswers(players: readonly SimulatedPlayer[]): PlayerAnswers[] {
  return players.map(({ id, answers }) => ({ player: id, level: 'average', answers }));
}

export function fitCommunity({ players, cards }: Community): Corrections {
  return fitDifficulty(countAnswers(shareAnswers(players), cards));
}

/** How hard each photo is to name from unlike choices, according to the engine. */
export function rateAll({ world }: Community, corrections: Corrections): number[] {
  return world.cards.map(
    (card) => rateDifficulty(card, { subject: 'species', way: 'unlike' }, corrections).value,
  );
}

/** How far off the engine is about photos, apart from what all of them have in common. */
export function photoError(community: Community, corrections: Corrections): number {
  const { world } = community;
  const errors = rateAll(community, corrections).map((rated, index) => {
    const card = world.cards[index];
    if (!card) throw new Error('Every rating belongs to a card');
    return rated - world.difficultyOf(card, { subject: 'species', way: 'unlike' });
  });
  const average = mean(errors);
  return typicalError(errors.map((error) => error - average));
}

/** How well photos settle as more players answer. */
export function settlePhotos(viewByBird: number, playerCounts: readonly number[]) {
  const all = makeCommunity({
    seed: 9,
    players: Math.max(...playerCounts),
    rounds: 12,
    viewByBird,
  });
  return {
    fromTags: photoError(all, noCorrections),
    afterAnswers: playerCounts.map((count) => {
      const some = { ...all, players: all.players.slice(0, count) };
      const counted = countAnswers(shareAnswers(some.players), some.cards);
      const names = counted.filter(({ asked }) => asked.subject === 'species');
      return {
        answersPerPhoto: names.length / all.world.cards.length,
        error: photoError(some, fitDifficulty(counted)),
      };
    }),
  };
}

/** Players practice for twelve days, and then review the same photos every year for five years. */
export function reviewYearly(players = 60) {
  const community = makeCommunity({ seed: 4, players, rounds: 12, photoMemory: 4 });
  const { world, random, cards } = community;
  const measure = () => {
    const every = community.players.flatMap(({ id, answers, known }) =>
      answers.flatMap(({ card: cardId, parts }): CountedPart[] => {
        const card = cards.get(cardId);
        if (!card) return [];
        const skill = known.skill.overall.value;
        return parts.map((part) => ({ ...part, player: id, card, skill, memory: 0 }));
      }),
    );
    return {
      first: rateAll(community, fitCommunity(community)),
      every: rateAll(community, fitDifficulty(every)),
      error: photoError(community, fitCommunity(community)),
      errorCountingAll: photoError(community, fitDifficulty(every)),
    };
  };
  const before = measure();
  for (const year of range(1, 6)) {
    for (const player of community.players) {
      playRounds(world, player, range(year * 365, year * 365 + 6), { random });
    }
  }
  const after = measure();
  const changes = after.first.map((value, index) => value - (before.first[index] ?? 0));
  return {
    averageChange: mean(changes),
    typicalChange: typicalError(changes),
    errorBefore: before.error,
    errorAfter: after.error,
    /** What would happen if repeat answers counted too. */
    errorCountingAll: after.errorCountingAll,
  };
}

/**
 * The same photos are asked in easy and hard ways, but not equally often: half of the photos are
 * mostly typed, and the other half mostly picked from unlike choices.
 */
export function mixWaysOfAsking(players = 150) {
  const community = makeCommunity({ seed: 12, players, rounds: 0 });
  const { world, random } = community;
  const isMostlyTyped = (index: number) => index % 2 === 0;
  for (const player of community.players) {
    world.cards.forEach((card, index) => {
      if (random() < 0.5) return;
      const typed = random() < (isMostlyTyped(index) ? 0.8 : 0.2);
      const way: SpeciesWay = typed ? 'typed' : 'unlike';
      const asked = { subject: 'species', way } as const;
      const part = { asked, choiceCount: typed ? 0 : 4, difficulty: 0, chance: 0 };
      // The questions are far apart, so memory of the bird does not get in the way.
      const now = player.answers.length * 30 * day;
      ask(world, player, { card, parts: [part] }, { random, now });
    });
  }
  const corrections = fitCommunity(community);
  const errors = rateAll(community, corrections).map((rated, index) => {
    const card = world.cards[index];
    if (!card) throw new Error('Every rating belongs to a card');
    return rated - world.difficultyOf(card, { subject: 'species', way: 'unlike' });
  });
  const errorOf = (typed: boolean) =>
    mean(errors.filter((_, index) => isMostlyTyped(index) === typed));
  const typing = { subject: 'species', way: 'typed' } as const;
  const [card] = world.cards;
  if (!card) throw new Error('The world has cards');
  return {
    /** How much harder the engine makes photos only because they were mostly typed. */
    unfairness: errorOf(true) - errorOf(false),
    photoError: photoError(community, corrections),
    typing: {
      firstGuess: rateQuestion(typing).value,
      fitted: rateQuestion(typing, corrections).value,
      real:
        world.difficultyOf(card, typing) - world.difficultyOf(card, { ...typing, way: 'unlike' }),
    },
  };
}

/** Five in a hundred photos carry the label of a look-alike. */
export function checkLabels(playerCounts: readonly number[]) {
  const community = makeCommunity({
    seed: 21,
    players: Math.max(...playerCounts),
    rounds: 12,
    mislabeled: 6,
  });
  const { world, cards } = community;
  return playerCounts.map((count) => {
    const counted = countAnswers(shareAnswers(community.players.slice(0, count)), cards);
    const suspects = findSuspectLabels(counted);
    const names = counted.filter(({ asked }: AnsweredPart) => asked.subject === 'species');
    const found = suspects.filter(
      ({ photo, pickedInstead }) => world.mislabeled.get(photo)?.id === pickedInstead,
    ).length;
    return {
      answersPerPhoto: names.length / world.cards.length,
      wrongLabels: world.mislabeled.size,
      found,
      falseAlarms: suspects.length - found,
      goodLabels: world.cards.length - world.mislabeled.size,
    };
  });
}

/**
 * Players name the hardest photos without being told what is right. One in ten has the label of a
 * look-alike, which is far more than in the packs.
 */
export function reviewPhotos(playerCounts: readonly number[]) {
  const seeds = range(0, 4);
  const communities = seeds.map((seed) =>
    makeCommunity({ seed: 40 + seed, players: Math.max(...playerCounts), rounds: 6 }),
  );
  const reviews = communities.map(({ world, players, random }) => {
    const asked = { subject: 'species', way: 'look-alikes' } as const;
    const hardest = [...world.cards]
      .sort((a, b) => rateDifficulty(b, asked).value - rateDifficulty(a, asked).value)
      .slice(0, 40);
    hardest.forEach((card, index) => {
      const real = world.taxa.find(({ taxon }) => taxon.id === card.taxon.lookAlikes[0]);
      if (index % 10 === 0 && real) world.mislabeled.set(card.photo, real.taxon);
    });
    const now = 30 * day;
    const parts = [{ asked, choiceCount: 5, difficulty: 0, chance: 0 }];
    return hardest.map((card) => {
      const real = world.mislabeled.get(card.photo);
      /** Half of the players who do not know the bird fall for the same wrong one. */
      const tempting = real ? card.taxon.id : (card.taxon.lookAlikes[0] ?? '');
      const vote = (player: SimulatedPlayer) => {
        // Everybody votes on their own, so what the engine learns from one vote is thrown away.
        const copy = { ...player, answers: [], known: structuredClone(player.known) };
        const { answer } = ask(world, copy, { card, parts }, { random, now, mode: 'challenge' });
        const given = answer.parts[0]?.given ?? '';
        const isTempted = given !== (real ?? card.taxon).id && random() < 0.5;
        return { player: player.known, given: isTempted ? tempting : given, votedAt: now };
      };
      return { card, isRight: !real, votes: players.map(vote) };
    });
  });
  const photos = reviews.flat();
  return playerCounts.map((count) => {
    const confirmed = photos.filter(({ card, votes }) => {
      const before = new Map([[card.taxon.id, labelTrust]]);
      const result = countVotes(votes.slice(0, count), { card, subject: 'species', before });
      return result?.isClear && result.answer === card.taxon.id;
    });
    const right = photos.filter(({ isRight }) => isRight).length;
    const confirmedRight = confirmed.filter(({ isRight }) => isRight).length;
    return {
      rightLabels: right,
      confirmedRight,
      wrongLabels: photos.length - right,
      confirmedWrong: confirmed.length - confirmedRight,
    };
  });
}
