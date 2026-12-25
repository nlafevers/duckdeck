import type { Taxon } from '../content/schema';
import type { Subject } from '../content/traits';
import { drawNormal, pickWeighted, shuffle, type Random } from '../game/random';
import { chanceOfKnowing, chanceOfRight, gapForChance, luckyGuess } from './chance';
import type { EngineCard } from './difficulty';
import type { LearningBird, LearningCard, LearningDeck, PossiblePart } from './learning-deck';
import { recall, shareLeft } from './memory';
import { skillFor, strengthFor, type Player } from './player';

/*
 * Rounds in learning mode (DESIGN.md §4.6, D-039). A round is filled with birds that are due for
 * review, then one or two new birds, then practice. For each card the bird comes first, then the
 * photo, and then the way of asking that brings the chance closest to the target.
 */

/** The share of answers that a player should get right. */
export const targetChance = 0.8;

/** How much the difficulties in a round differ, in steps. */
const spread = 1;

/** A bird is due while the chance of naming it is about to fall below the target... */
const dueChance = targetChance + 0.05;
/** ...and enough of the memory has faded for a review to help. */
const dueShareLeft = 0.6;

/** One in this many cards can be a new bird, and no more than two. */
const cardsPerNewBird = 5;
const maxNewBirds = 2;

/** A species appears no more often than this in a round, unless there are too few others. */
const maxCardsPerBird = 2;

/** Photos from this many last answers are avoided. */
const recentPhotoCount = 20;

/** Questions whose chance is this close to the best one are as good. */
const tolerance = 0.03;

export interface PlannedPart extends PossiblePart {
  /** The chance that the player gets this part right. */
  chance: number;
}

export interface PlannedQuestion {
  card: EngineCard;
  /** The species first, then anything else that the question asks. */
  parts: PlannedPart[];
  reason: 'review' | 'new' | 'practice';
}

export interface LearningRound {
  questions: PlannedQuestion[];
  /**
   * Whether learning mode has too little left to teach. The round then holds only birds that are
   * due for review, and may be empty, unless the player wants to practice anyway.
   */
  outgrown: boolean;
}

export interface LearningRoundOptions {
  count: number;
  /** The current time, in milliseconds since 1970. */
  now: number;
  random: Random;
  /** Fills the round even when the player has outgrown the birds, with the hardest questions. */
  practiceAnyway?: boolean;
}

/** What else a question can ask, besides the species. */
const extraSubjects: readonly (readonly Subject[])[] = [
  ['form'],
  ['age'],
  ['sex'],
  ['sex', 'age', 'eclipse'],
];

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function shareRight(parts: readonly PlannedPart[]): number {
  return mean(parts.map(({ chance }) => chance));
}

/** Every question that can be asked about a card, with the player's chances. */
function listQuestions(
  { card, species, traits }: LearningCard,
  player: Player,
  now: number,
): PlannedPart[][] {
  const strengths = new Map<Subject, number>();
  const plan = (part: PossiblePart): PlannedPart => {
    const { subject } = part.asked;
    const strength = strengths.get(subject) ?? strengthFor(player, card, subject, now).value;
    strengths.set(subject, strength);
    const chance = chanceOfRight(strength - part.difficulty, luckyGuess(part.choiceCount));
    return { ...part, chance };
  };
  const others = traits.map(plan);
  return species.map(plan).flatMap((name) => {
    // A player who is still learning to name the bird is not asked for more.
    if (name.chance < targetChance) return [[name]];
    const extras = extraSubjects
      .map((subjects) => others.filter(({ asked }) => subjects.includes(asked.subject)))
      .filter((parts, index) => parts.length === extraSubjects[index]?.length);
    return [[name], ...extras.map((parts) => [name, ...parts])];
  });
}

interface Status {
  bird: LearningBird;
  /** The chance of naming the bird on an average card, from choices of the same group. */
  chance: number;
  /** About to be forgotten, or missed in a challenge (D-053). */
  due: boolean;
  /** Never asked before, and the player's skill alone is not enough to name it. */
  isNew: boolean;
  /** Even the hardest question about the bird is easier than the target. */
  outgrown: boolean;
}

function readStatus(bird: LearningBird, player: Player, now: number): Status {
  const { taxon, difficulty, cards } = bird;
  const memory = player.birds.get(taxon.id);
  const strength = skillFor(player, taxon, 'species').value + recall(memory, now).value;
  const chance = chanceOfRight(strength - difficulty, luckyGuess(4));
  return {
    bird,
    chance,
    due:
      player.toReview.has(taxon.id) ||
      (memory !== undefined && chance < dueChance && shareLeft(memory, now) < dueShareLeft),
    isNew: memory === undefined && chance < targetChance,
    outgrown: cards.every((card) =>
      listQuestions(card, player, now).every((parts) => shareRight(parts) > targetChance),
    ),
  };
}

/** A bird that the player has met. A rusty one is due for review. */
export interface KnownBird {
  taxon: Taxon;
  state: 'sharp' | 'rusty';
}

/** The birds that the player can name now, and those that are due for review. */
export function listKnownBirds(deck: LearningDeck, player: Player, now: number): KnownBird[] {
  return deck.flatMap((bird): KnownBird[] => {
    const { taxon } = bird;
    const { chance, due } = readStatus(bird, player, now);
    if (due) return [{ taxon, state: 'rusty' }];
    return player.birds.has(taxon.id) && chance >= dueChance ? [{ taxon, state: 'sharp' }] : [];
  });
}

/** How many cards of a round these birds can fill. */
function capacityOf(statuses: readonly Status[]): number {
  return statuses.reduce((sum, { bird }) => sum + Math.min(maxCardsPerBird, countPhotos(bird)), 0);
}

function countPhotos({ cards }: LearningBird): number {
  return new Set(cards.map(({ card }) => card.photo)).size;
}

export function planLearningRound(
  deck: LearningDeck,
  player: Player,
  { count, now, random, practiceAnyway = false }: LearningRoundOptions,
): LearningRound {
  const statuses = deck.map((bird) => readStatus(bird, player, now));
  const toLearn = statuses.filter(({ outgrown }) => !outgrown);
  const outgrown = capacityOf(toLearn) < Math.min(count, capacityOf(statuses));

  const wanted = drawChances(count, random);
  const recent = findRecentPhotos(player);
  const round: PlannedQuestion[] = [];
  /** How much lower the chances so far should have been, in total. */
  let excess = 0;

  function cardsOf({ taxon }: LearningBird): number {
    return round.filter(({ card }) => card.taxon.id === taxon.id).length;
  }
  function hasUnusedPhoto({ cards }: LearningBird): boolean {
    return cards.some(({ card }) => round.every((question) => question.card.photo !== card.photo));
  }
  function add(bird: LearningBird, reason: PlannedQuestion['reason']) {
    const unused = bird.cards.filter(({ card }) =>
      round.every((question) => question.card.photo !== card.photo),
    );
    const notRecent = unused.filter(({ card }) => !recent.has(card.photo));
    const aim = wanted[round.length] ?? targetChance;
    const question = pickQuestion(
      notRecent.length > 0 ? notRecent : unused,
      // The rest of the round makes up for cards that could not be as hard or easy as they should.
      aim - excess / (count - round.length),
      player,
      { now, random },
    );
    excess += shareRight(question.parts) - aim;
    round.push({ ...question, reason });
  }

  // The birds that the player is closest to forgetting come first.
  const due = statuses.filter((status) => status.due).sort((a, b) => a.chance - b.chance);
  for (const { bird } of due.slice(0, count)) add(bird, 'review');
  if (outgrown && !practiceAnyway) return { questions: interleave(round, random), outgrown };

  const unmet = toLearn.filter(({ isNew }) => isNew);
  function addNewBird(): boolean {
    const open = unmet.filter(({ bird }) => cardsOf(bird) === 0);
    // Common birds come first, and easy ones before hard ones.
    const next = pickWeighted(
      open.map(({ bird }) => ({ bird, weight: bird.weight * 2 ** -bird.difficulty })),
      random,
    );
    if (next) add(next.bird, 'new');
    return next !== undefined;
  }
  if (due.length <= count / 2) {
    const newBirds = Math.min(maxNewBirds, Math.ceil(count / cardsPerNewBird));
    for (let index = 0; index < newBirds && round.length < count; index++) addNewBird();
  }

  while (round.length < count) {
    const met = toLearn
      .filter(({ bird, isNew }) => (!isNew || cardsOf(bird) > 0) && hasUnusedPhoto(bird))
      .map(({ bird }) => bird);
    const next = pickWeighted(
      met.filter((bird) => cardsOf(bird) < maxCardsPerBird),
      random,
    );
    if (next) add(next, 'practice');
    else if (!addNewBird()) {
      // The deck is small: show birds more often, and then birds that need no practice.
      const others = deck.filter(hasUnusedPhoto);
      const any = pickWeighted(met.length > 0 ? met : others, random);
      if (!any) break;
      add(any, 'practice');
    }
  }
  return { questions: interleave(round, random), outgrown };
}

/** The chances to aim for: a normal distribution of difficulties around the target. */
function drawChances(count: number, random: Random): number[] {
  const values = Array.from({ length: count }, () => drawNormal(random));
  const average = mean(values);
  const center = gapForChance(targetChance, luckyGuess(0));
  return values.map((value) => chanceOfKnowing(center + spread * (value - average)));
}

/** The photos that the player saw last. */
export function findRecentPhotos({ photos }: Player): Set<string> {
  const newestFirst = [...photos].sort(([, a], [, b]) => b.practicedAt - a.practicedAt);
  return new Set(newestFirst.slice(0, recentPhotoCount).map(([photo]) => photo));
}

/** Picks a photo that can come close to the chance, and then the way of asking that does. */
function pickQuestion(
  cards: readonly LearningCard[],
  wanted: number,
  player: Player,
  { now, random }: Pick<LearningRoundOptions, 'now' | 'random'>,
): Omit<PlannedQuestion, 'reason'> {
  const options = shuffle(cards, random).flatMap((card) => {
    const [best] = listQuestions(card, player, now)
      .map((parts) => ({ card: card.card, parts, distance: Math.abs(shareRight(parts) - wanted) }))
      .sort((a, b) => a.distance - b.distance);
    return best ? [best] : [];
  });
  const closest = Math.min(...options.map(({ distance }) => distance));
  const good = options.filter(({ distance }) => distance <= closest + tolerance);
  // Photos that the player has never seen test the bird, not the picture.
  const chosen = good.find(({ card }) => !player.photos.has(card.photo)) ?? good[0];
  if (!chosen) throw new Error('A bird needs at least one unused photo');
  return { card: chosen.card, parts: chosen.parts };
}

/** Mixes the birds, and avoids showing the same one twice in a row. */
function interleave(round: readonly PlannedQuestion[], random: Random): PlannedQuestion[] {
  const left = shuffle(round, random);
  const result: PlannedQuestion[] = [];
  const idOf = ({ card }: PlannedQuestion) => card.taxon.id;
  while (left.length > 0) {
    const previous = result.at(-1);
    const isOther = (question: PlannedQuestion) => !previous || idOf(question) !== idOf(previous);
    // A bird with more than half of the cards that are left has to come now.
    const isMost = (question: PlannedQuestion) =>
      left.filter((other) => idOf(other) === idOf(question)).length > left.length / 2;
    const most = left.findIndex((question) => isOther(question) && isMost(question));
    const next = most >= 0 ? most : left.findIndex(isOther);
    result.push(...left.splice(Math.max(0, next), 1));
  }
  return result;
}
