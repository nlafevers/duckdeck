import type { LookAlikeGroup, Taxon } from '../content/schema';
import { traits, type Trait } from '../content/traits';
import {
  knownSubjects,
  rateDifficulty,
  type Asked,
  type Limits,
  type SpeciesWay,
} from '../engine/difficulty';
import { findRecentPhotos } from '../engine/learning-round';
import type { Player } from '../engine/player';
import { abundanceWeights, listDeckCards, type Deck, type DeckCard } from '../game/deck';
import { buildQuestion, type Question } from '../game/question';
import { pickWeighted, shuffle, type Random } from '../game/random';

/*
 * Rounds in ID Challenge Mode (DESIGN.md §2.6, D-053, D-054). The player sets the difficulty by
 * choosing the birds, how much to name, how to answer, and the time.
 */

/** How much of each bird the player has to name. */
export const namings = ['species', 'sex', 'everything'] as const;
export type Naming = (typeof namings)[number];

export const answerWays = ['choices', 'typed'] as const;
export type AnswerWay = (typeof answerWays)[number];

/** In seconds. Null is as long as the player likes. */
export const answerTimes = [10, 20, 30, null] as const;
export type AnswerTime = (typeof answerTimes)[number];
export const photoTimes = [2, 3, 5, 10, null] as const;
export type PhotoTime = (typeof photoTimes)[number];

export interface ChallengeSettings {
  /** The ID of a bird set. */
  birds: string;
  naming: Naming;
  /** Applies only to sets with too many birds to show all of them as choices. */
  answerBy: AnswerWay;
  answerTime: AnswerTime;
  /** How long the photo shows. */
  photoTime: PhotoTime;
}

export const defaultChallenge: ChallengeSettings = {
  birds: 'all',
  naming: 'species',
  answerBy: 'choices',
  answerTime: null,
  photoTime: null,
};

/** Birds that a challenge can draw from. */
export interface BirdSet {
  id: string;
  name: string;
  /** Includes birds without photos, which can still be answer choices. */
  taxa: readonly Taxon[];
  /** How many of the photos in the deck show these birds. */
  photoCount: number;
}

/** A challenge needs at least this many photos, and birds that have some. */
const minimumPhotos = 5;
const minimumBirds = 2;

/** The most answers to choose from. */
const maxChoices = 6;
/** How many choices there are when a bird resembles none of the others. */
const unlikeChoices = 4;

/**
 * The sets of birds that the deck has enough photos for: all of them, the rare ones, and the
 * look-alike groups. Rare birds and groups come with their look-alikes, because those are what they
 * have to be told apart from.
 */
export function listBirdSets(deck: Deck, groups: readonly LookAlikeGroup[]): BirdSet[] {
  const { taxa, photos, distantLookAlikes } = deck;
  const all = [...taxa.map(({ taxon }) => taxon), ...distantLookAlikes];
  const rare = taxa.filter(({ weight }) => weight === abundanceWeights.rare);
  const countPhotos = (id: string) => photos.filter(({ photo }) => photo.taxon === id).length;

  function makeSet(id: string, name: string, core: readonly string[]): BirdSet[] {
    const members = all.filter(
      (taxon) => core.includes(taxon.id) || taxon.lookAlikes.some((other) => core.includes(other)),
    );
    const counts = members.map((taxon) => countPhotos(taxon.id));
    const photoCount = counts.reduce((sum, count) => sum + count, 0);
    const isPlayable =
      core.some((taxon) => countPhotos(taxon) > 0) &&
      photoCount >= minimumPhotos &&
      counts.filter((count) => count > 0).length >= minimumBirds;
    return isPlayable ? [{ id, name, taxa: members, photoCount }] : [];
  }

  return [
    ...makeSet(
      'all',
      'All birds',
      all.map(({ id }) => id),
    ),
    ...makeSet(
      'rare',
      'Rare birds',
      rare.map(({ taxon }) => taxon.id),
    ),
    ...groups.flatMap(({ id, name, taxa: core }) => makeSet(id, name, core)),
  ];
}

/**
 * Whether every bird of a set is shown as a choice. The player knows which birds a small set holds,
 * so typing would be no harder than choosing, and could not be paid fairly.
 */
export function showsAllBirds({ taxa }: Pick<BirdSet, 'taxa'>): boolean {
  return taxa.length <= maxChoices;
}

function isAlike(taxon: Taxon, other: Taxon): boolean {
  return taxon.lookAlikes.includes(other.id) || taxon.group === other.group;
}

/** The birds to choose from: only similar ones, unless there are none. */
export function drawSimilar(taxon: Taxon, set: Pick<BirdSet, 'taxa'>, random: Random): Taxon[] {
  if (showsAllBirds(set)) {
    return [...set.taxa].sort((a, b) => a.commonName.localeCompare(b.commonName));
  }
  const others = shuffle(
    set.taxa.filter(({ id }) => id !== taxon.id),
    random,
  );
  const rank = ({ id }: Taxon) => (taxon.lookAlikes.includes(id) ? 0 : 1);
  const alike = others
    .filter((other) => isAlike(taxon, other))
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, maxChoices - 1);
  const wrong = alike.length > 0 ? alike : others.slice(0, unlikeChoices - 1);
  return shuffle([taxon, ...wrong], random);
}

/** How similar the choices are, which decides how hard they make the question. */
export function describeWay(taxon: Taxon, choices: readonly Taxon[]): SpeciesWay {
  if (choices.some(({ id }) => taxon.lookAlikes.includes(id))) return 'look-alikes';
  const others = choices.filter(({ id }) => id !== taxon.id);
  return others.some((other) => isAlike(taxon, other)) ? 'same-group' : 'unlike';
}

const wantedTraits: Record<Naming, readonly Trait[]> = {
  species: [],
  sex: ['sex'],
  everything: traits,
};

export interface ChallengeOptions {
  /** How many cards. Small sets may have fewer photos, which makes the round shorter. */
  length: number;
  player: Player;
  /** Whether typing suggests a name once the letters fit a single bird. */
  suggestNames?: boolean;
  random?: Random;
}

/** Makes a round of questions, each with a different photo. */
export function createChallenge(
  deck: Deck,
  set: BirdSet,
  { naming, answerBy, answerTime, photoTime }: ChallengeSettings,
  { length, player, suggestNames = false, random = Math.random }: ChallengeOptions,
): Question[] {
  const toMs = (seconds: number | null) => (seconds === null ? null : seconds * 1000);
  const limits: Limits = { answerMs: toMs(answerTime), photoMs: toMs(photoTime) };
  const isTyped = answerBy === 'typed' && !showsAllBirds(set);
  const members = new Set(set.taxa.map(({ id }) => id));
  const recent = findRecentPhotos(player);
  let left = listDeckCards(deck).filter(({ taxon }) => members.has(taxon.id));

  const questions: Question[] = [];
  while (questions.length < length && left.length > 0) {
    // Every bird is as likely as the others, also the rare ones.
    const [bird] = shuffle([...new Set(left.map(({ taxon }) => taxon))], random);
    if (!bird) break;
    const choices = isTyped ? [] : drawSimilar(bird, set, random);
    const way = !isTyped
      ? describeWay(bird, choices)
      : suggestNames
        ? 'typed-with-suggestions'
        : 'typed';
    const species: Asked = { subject: 'species', way, limits };
    const listTraits = ({ card }: DeckCard) =>
      knownSubjects(card).filter((subject) =>
        wantedTraits[naming].some((wanted) => wanted === subject),
      );

    const own = left.filter(({ taxon }) => taxon.id === bird.id);
    const notRecent = own.filter(({ card }) => !recent.has(card.photo));
    const candidates = notRecent.length > 0 ? notRecent : own;
    // The photos that settle the most of what the player wants to be asked.
    const mostTraits = Math.max(...candidates.map((entry) => listTraits(entry).length));
    const drawn = pickWeighted(
      candidates
        .filter((entry) => listTraits(entry).length === mostTraits)
        // Hard photos come up more often: twice as often for every step.
        .map((entry) => ({
          ...entry,
          weight: 2 ** rateDifficulty(entry.card, species, deck.corrections).value,
        })),
      random,
    );
    if (!drawn) break;
    const others = listTraits(drawn).map((subject): Asked => ({ subject, way: 'both', limits }));
    questions.push(buildQuestion(drawn, [species, ...others], choices, deck.corrections));
    left = left.filter(({ card }) => card.photo !== drawn.card.photo);
  }
  return questions;
}
