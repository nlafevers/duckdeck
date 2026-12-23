import { makeTaxon } from '../content/fixtures';
import type { Confusion, PhotoTags, SpeciesGroup, Taxon } from '../content/schema';
import { readTraits, type Subject } from '../content/traits';
import { drawNormal, shuffle, type Random } from '../game/random';
import type { Answer, AnsweredPart } from './answer';
import { chanceOfKnowing, luckyGuess } from './chance';
import {
  firstGuess,
  firstGuessVariance,
  partKeys,
  type Asked,
  type Corrections,
  type DifficultyPart,
  type EngineCard,
} from './difficulty';
import { day } from './fixtures';
import { averageCard } from './first-guesses';
import { buildLearningDeck, type LearningDeck } from './learning-deck';
import { planLearningRound, type LearningRound, type PlannedQuestion } from './learning-round';
import { createPlayer, learnFrom, type Player, type StartingLevel } from './player';
import { scoreAnswer, type ScoredPart } from './points';

/*
 * Simulated birds, photos, and players, to test the engine (DESIGN.md §4.8). The real difficulty of
 * every photo and the real skill of every player are known here. The engine sees only answers.
 */

export interface World {
  taxa: { taxon: Taxon; weight: number }[];
  cards: EngineCard[];
  deck: LearningDeck;
  /** How hard it really is, in steps. */
  difficultyOf: (card: EngineCard, asked: Asked) => number;
  /** How far the photo really is from what its tags say: the view, the bird, and the photo. */
  errorOf: (card: EngineCard, asked: Asked) => number;
  /** The bird that is really in the photo, for photos with the wrong label. By photo ID. */
  mislabeled: Map<string, Taxon>;
}

export interface WorldOptions {
  species?: number;
  photosPerSpecies?: number;
  /** How much some views hurt some birds more than others, in steps. */
  viewByBird?: number;
  corrections?: Corrections;
}

const groups: readonly SpeciesGroup[] = ['dabbler', 'diver', 'sea-duck', 'merganser', 'goose'];

function pick<const T>(items: readonly T[], random: Random): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new Error('Nothing to pick from');
  return item;
}

/** Tags that make the average card about as hard as the average photo collected so far. */
function drawTags(random: Random): PhotoTags {
  const isMale = random() < 0.65;
  const malePlumage = random() < 0.9 ? 'breeding' : 'eclipse';
  return {
    sex: isMale ? 'male' : 'female',
    age: 'adult',
    plumage: isMale ? malePlumage : 'unknown',
    pose: pick(['swimming', 'swimming', 'swimming', 'standing', 'flying'], random),
    view: pick(['side', 'side', 'side', 'front', 'back'], random),
    light: pick(['good', 'good', 'good', 'good', 'good', 'flat', 'low'], random),
    distance: pick(['close', 'close', 'close', 'close', 'medium', 'medium', 'far'], random),
    visibleFieldMarks: ['head', 'bill', 'wing'].slice(0, pick([2, 3, 3], random)),
  };
}

/** What ways of asking really add to the first guesses. Unlike choices stay the reference. */
const questionErrors: Partial<Record<Asked['way'], number>> = { 'look-alikes': 0.4, typed: 0.6 };

export function makeWorld(random: Random, options: WorldOptions = {}): World {
  const { species = 40, photosPerSpecies = 12, viewByBird = 0, corrections } = options;
  const perGroup = species / groups.length;
  const taxa = Array.from({ length: species }, (_, index) => {
    const group = Math.floor(index / perGroup);
    /** The next bird in the same group. */
    const near = (offset: number) =>
      `bird-${String(group * perGroup + ((index + offset) % perGroup))}`;
    const confusion: readonly Confusion[] = ['low', 'low', 'medium', 'high'];
    const taxon = makeTaxon(`bird-${String(index)}`, {
      group: groups[group] ?? 'dabbler',
      lookAlikes: [near(1), near(perGroup - 1)],
      confusion: { breedingMale: pick(confusion, random), other: pick(confusion, random) },
    });
    return { taxon, weight: pick([4, 2, 1], random) };
  });
  const cards = taxa.flatMap(({ taxon }) =>
    Array.from({ length: photosPerSpecies }, (_, index): EngineCard => {
      const id = `${taxon.id}-photo-${String(index)}`;
      return { id, photo: id, taxon, tags: drawTags(random), crop: null };
    }),
  );

  const errors = new Map<string, number>();
  /** An error that is drawn once, and then stays the same. */
  function errorFor(key: string, variance: number): number {
    const error = errors.get(key) ?? drawNormal(random) * Math.sqrt(variance);
    errors.set(key, error);
    return error;
  }
  const errorOf = (card: EngineCard, asked: Asked) => {
    const keys = partKeys(card, asked);
    const parts: readonly DifficultyPart[] = ['bird', 'view', 'photo'];
    return (
      parts.reduce((sum, part) => sum + errorFor(keys[part], firstGuessVariance[part]), 0) +
      errorFor(`${keys.bird} ${keys.view}`, viewByBird ** 2)
    );
  };
  const difficultyOf = (card: EngineCard, asked: Asked) => {
    const guess = Object.values(firstGuess(card, asked)).reduce((sum, value) => sum + value, 0);
    return guess + errorOf(card, asked) + (questionErrors[asked.way] ?? 0);
  };
  return {
    taxa,
    cards,
    deck: buildLearningDeck({ taxa, cards }, { corrections }),
    difficultyOf,
    errorOf,
    mislabeled: new Map(),
  };
}

interface TrueMemory {
  strength: number;
  halfLife: number;
  practicedAt: number;
}

export interface SimulatedPlayer {
  id: string;
  /** The real skill, in steps. */
  skill: number;
  /** What the engine believes about the player. */
  known: Player;
  answers: Answer[];
  /** Picks answers without looking. */
  guesses: boolean;
  /** How much easier a photo is for a player who has seen it, however long ago. */
  photoMemory: number;
  /** How much better or worse the player knows each bird than their skill says. */
  quirks: Map<string, number>;
  memories: Map<string, TrueMemory>;
  seen: Set<string>;
}

/**
 * The real skill is given in steps above the easiest view of a bird, so that simulations do not
 * depend on where zero is (D-072).
 */
export function makeSimulatedPlayer(
  aboveEasiest: number,
  options: { level?: StartingLevel; guesses?: boolean; photoMemory?: number; id?: string } = {},
): SimulatedPlayer {
  return {
    id: options.id ?? crypto.randomUUID(),
    skill: aboveEasiest - averageCard,
    known: createPlayer(options.level),
    answers: [],
    guesses: options.guesses ?? false,
    photoMemory: options.photoMemory ?? 2,
    quirks: new Map(),
    memories: new Map(),
    seen: new Set(),
  };
}

function leftOf(memory: TrueMemory | undefined, now: number): number {
  if (!memory) return 0;
  return memory.strength * 2 ** (-(now - memory.practicedAt) / day / memory.halfLife);
}

/** The gap that really decides whether the player knows. */
function realGap(
  world: World,
  player: SimulatedPlayer,
  card: EngineCard,
  asked: Asked,
  random: Random,
  now: number,
): number {
  const { id } = card.taxon;
  const quirk = player.quirks.get(id) ?? drawNormal(random) * 0.8;
  player.quirks.set(id, quirk);
  const bird = asked.subject === 'species' ? quirk + leftOf(player.memories.get(id), now) : 0;
  const photo = player.seen.has(card.photo) ? player.photoMemory : 0;
  return player.skill + bird + photo - world.difficultyOf(card, asked);
}

/** Memory that works much as the engine assumes, but not with the same numbers. */
function remember(
  player: SimulatedPlayer,
  { taxon }: EngineCard,
  right: boolean,
  random: Random,
  now: number,
): void {
  const memory = player.memories.get(taxon.id);
  const left = leftOf(memory, now);
  const strength = left + 0.5 * (4 - left);
  let halfLife = memory?.halfLife ?? 2 * Math.exp(drawNormal(random) * 0.5);
  if (memory && now - memory.practicedAt > day / 2) {
    const faded = 1 - left / memory.strength;
    halfLife = Math.min(400, Math.max(1, halfLife * (right ? 1.2 + 1.5 * faded : 0.6)));
  }
  player.memories.set(taxon.id, { strength, halfLife, practicedAt: now });
}

function wrongAnswers({ taxa }: World, taxon: EngineCard['taxon'], way: Asked['way']): string[] {
  const others = taxa.map((entry) => entry.taxon).filter(({ id }) => id !== taxon.id);
  const sameGroup = others.filter(({ group }) => group === taxon.group);
  const lookAlikes = others.filter(({ id }) => taxon.lookAlikes.includes(id));
  if (way === 'unlike')
    return others.filter((bird) => !sameGroup.includes(bird)).map(({ id }) => id);
  if (way === 'same-group') return sameGroup.map(({ id }) => id);
  return [...new Set([...lookAlikes, ...sameGroup])].map(({ id }) => id);
}

function answerPart(
  world: World,
  player: SimulatedPlayer,
  card: EngineCard,
  { asked, choiceCount }: PossibleQuestion['parts'][number],
  random: Random,
  now: number,
): AnsweredPart {
  const isSpecies = asked.subject === 'species';
  const answers: Record<Exclude<Subject, 'species'>, readonly string[]> = {
    sex: ['drake', 'hen'],
    age: ['adult', 'young'],
    eclipse: ['yes', 'no'],
  };
  const truth =
    asked.subject === 'species' ? card.taxon.id : readTraits(card.tags, card.taxon)[asked.subject];
  if (truth === undefined) throw new Error('The tags do not settle the answer');
  const options =
    asked.subject === 'species'
      ? wrongAnswers(world, card.taxon, asked.way)
      : answers[asked.subject].filter((answer) => answer !== truth);
  const isLookAlikes = asked.way === 'look-alikes';
  const wrong = (isLookAlikes || !isSpecies ? options : shuffle(options, random)).slice(
    0,
    Math.max(1, choiceCount - 1),
  );
  const choices = choiceCount > 0 ? shuffle([truth, ...wrong], random) : [];
  const inPhoto = (isSpecies && world.mislabeled.get(card.photo)) || card.taxon;
  const gap = realGap(world, player, { ...card, taxon: inPhoto }, asked, random, now);
  const known = inPhoto === card.taxon ? truth : inPhoto.id;
  const canPick = choices.length === 0 || choices.includes(known);
  const knows = !player.guesses && canPick && random() < chanceOfKnowing(gap);
  const isLucky = random() < luckyGuess(choiceCount);
  const unknown = isLucky ? truth : pick(wrong, random);
  const given = knows ? known : unknown;
  return {
    asked,
    choices,
    given,
    right: given === truth,
  };
}

type PossibleQuestion = Pick<PlannedQuestion, 'card' | 'parts'>;

export interface AnsweredQuestion {
  question: PossibleQuestion;
  answer: Answer;
  points: number;
  /** What "I don't know" would have earned. */
  pointsForUnknown: number;
}

export interface AskOptions {
  random: Random;
  now: number;
  mode?: Answer['mode'];
}

/** The player answers one question, and the engine learns from it. */
export function ask(
  world: World,
  player: SimulatedPlayer,
  question: PossibleQuestion,
  { random, now, mode = 'learning' }: AskOptions,
): AnsweredQuestion {
  const { card } = question;
  const parts = question.parts.map((part) => answerPart(world, player, card, part, random, now));
  const answer: Answer = { card: card.id, mode, answeredAt: now, parts };
  learnFrom(player.known, card, answer);
  player.answers.push(answer);
  player.seen.add(card.photo);
  remember(player, card, parts[0]?.right ?? false, random, now);
  const score = (outcome?: 'unknown') =>
    scoreAnswer(
      card,
      question.parts.map(({ asked, choiceCount }, index): ScoredPart => {
        const right = parts[index]?.right ? 'right' : 'wrong';
        return { asked, choiceCount, outcome: outcome ?? right };
      }),
    );
  return { question, answer, points: score(), pointsForUnknown: score('unknown') };
}

export interface PlayedRound {
  day: number;
  round: LearningRound;
  answers: AnsweredQuestion[];
  /** The share of parts answered right. */
  right: number;
  /** The share that the engine expected. */
  expected: number;
}

/** Plays one round of learning mode on each of these days. */
export function playRounds(
  world: World,
  player: SimulatedPlayer,
  days: readonly number[],
  { random, count = 10 }: { random: Random; count?: number },
): PlayedRound[] {
  return days.map((today) => {
    const now = today * day;
    const round = planLearningRound(world.deck, player.known, { count, now, random });
    const expected = mean(
      round.questions.flatMap(({ parts }) => parts.map(({ chance }) => chance)),
    );
    const answers = round.questions.map((question, index) =>
      ask(world, player, question, { random, now: now + index * 10_000 }),
    );
    const right = mean(answers.flatMap(({ answer }) => answer.parts.map((part) => +part.right)));
    return { day: today, round, answers, right, expected };
  });
}

export function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** The typical size of errors around zero. */
export function typicalError(errors: readonly number[]): number {
  return Math.sqrt(mean(errors.map((error) => error ** 2)));
}

/** Whole numbers from `from` up to but not including `to`. */
export function range(from: number, to: number): number[] {
  return Array.from({ length: to - from }, (_, index) => from + index);
}
