import type { PackManifest, Region, Taxon } from '../content/schema';
import { readTraits } from '../content/traits';
import type { Asked, Corrections, EngineCard, Limits } from '../engine/difficulty';
import { rateDifficulty } from '../engine/difficulty';
import { findRecentPhotos } from '../engine/learning-round';
import type { Player } from '../engine/player';
import { typicalChanceAt } from '../engine/points';
import type { TableBag } from '../bag-limits/bag-limits';
import { photoTimes, type PhotoTime } from '../challenge/challenge';
import { buildDeck, listDeckCards, type Deck, type DeckCard } from '../game/deck';
import {
  countLimit,
  findViolation,
  hasHenLimit,
  isBagFull,
  type HuntedBird,
  type HuntRules,
  type Violation,
} from './hunt-judge';
import {
  huntNamings,
  nameChoices,
  perfectHunt,
  scoreHunt,
  type HuntNaming,
  type HuntStakes,
  type HuntTally,
} from './hunt-score';
import { buildQuestion, drawChoices, type Question, type Response } from '../game/question';
import { pickWeighted, type Random } from '../game/random';

/*
 * A hunt in Hunt Challenge Mode (DESIGN.md §2.4, D-042). The player fires or holds on one bird after
 * the other until the bag is full, the birds run out, or they go home.
 */

/** In seconds. Null is as long as the player likes. */
export const decisionTimes = [5, 10, 20, null] as const;
export type DecisionTime = (typeof decisionTimes)[number];

/** How many birds come by. Null goes on until the bag is full. */
export const huntLengths = [null, 20, 10, 5] as const;
export type HuntLength = (typeof huntLengths)[number];

/** In perfect hunts. */
export const badShotCosts = [1, 2, 3] as const;
export type BadShotCost = (typeof badShotCosts)[number];

export { huntNamings, photoTimes };

export interface HuntSettings {
  /** The IDs of the bags that the player wants to fill. */
  bags: string[];
  length: HuntLength;
  photoTime: PhotoTime;
  decisionTime: DecisionTime;
  /** Whether the player sees what is in the bag. */
  showBag: boolean;
  naming: HuntNaming;
  /** Whether a wrong name counts as a bad shot. Only matters when the player names the birds. */
  strictNaming: boolean;
  /** Whether a bad shot ends the hunt. */
  strict: boolean;
  badShotCost: BadShotCost;
}

export const defaultHunt: HuntSettings = {
  bags: ['ducks'],
  length: null,
  photoTime: null,
  decisionTime: null,
  showBag: true,
  naming: 'none',
  strictNaming: false,
  strict: false,
  badShotCost: 1,
};

/** The flyways that a place lies in. A flyway counts as its own. */
export function findFlyways(regions: readonly Region[], id: string): string[] {
  const region = regions.find((other) => other.id === id);
  if (!region) return [];
  if (region.kind === 'flyway') return [region.id];
  return region.parents.flatMap((parent) => findFlyways(regions, parent.region));
}

/** A bird that can come by, and everything needed to judge the shot. */
export interface HuntCard extends DeckCard {
  bird: HuntedBird;
  /** How often the species comes by, compared with the others. */
  weight: number;
}

function listHuntCards(deck: Deck, rules: HuntRules): HuntCard[] {
  const weights = new Map(deck.taxa.map(({ taxon, weight }) => [taxon.id, weight]));
  return listDeckCards(deck).flatMap((entry) => {
    const { taxon, card } = entry;
    const { sex } = readTraits(card.tags, taxon);
    // Nobody can judge such a shot from the photo.
    if (sex === undefined && hasHenLimit(rules, taxon.id)) return [];
    const bird = { taxon: taxon.id, isHen: sex === 'hen' };
    return [{ ...entry, bird, weight: weights.get(taxon.id) ?? 1 }];
  });
}

/** Birds that the player can choose to hunt. */
export interface HuntChoice {
  bag: TableBag;
  /** How many of them make a full bag. */
  limit: number;
}

const countPhotos = (cards: readonly HuntCard[]) =>
  new Set(cards.map(({ card }) => card.photo)).size;

function findBag({ bags }: HuntRules, taxon: string): TableBag | undefined {
  return bags.find(({ taxa }) => taxa.includes(taxon));
}

const listTaxa = (cards: readonly HuntCard[]): Taxon[] => [
  ...new Map(cards.map(({ taxon }) => [taxon.id, taxon])).values(),
];

/** The bags that the deck has enough legal birds for. */
export function listHuntChoices(deck: Deck, rules: HuntRules): HuntChoice[] {
  const legal = listHuntCards(deck, rules).filter(
    ({ bird }) => findViolation(rules, [], bird) === null,
  );
  return rules.bags.flatMap((bag) => {
    const own = legal.filter(({ taxon }) => findBag(rules, taxon.id)?.id === bag.id);
    const limit = countLimit(rules, listTaxa(own));
    return limit > 0 && countPhotos(own) >= limit ? [{ bag, limit }] : [];
  });
}

/** The bags that the player chose, or the first one when this place has none of them. */
export function resolveBags(choices: readonly HuntChoice[], chosen: readonly string[]): string[] {
  const kept = choices.filter(({ bag }) => chosen.includes(bag.id));
  return (kept.length > 0 ? kept : choices.slice(0, 1)).map(({ bag }) => bag.id);
}

export function toLimits({
  decisionTime,
  photoTime,
}: Pick<HuntSettings, 'decisionTime' | 'photoTime'>): Limits {
  const toMs = (seconds: number | null) => (seconds === null ? null : seconds * 1000);
  return { answerMs: toMs(decisionTime), photoMs: toMs(photoTime) };
}

/** Everything about a hunt that does not change while it goes on. */
export interface Hunt extends HuntStakes {
  id: string;
  /** The ID of the place whose limits count. */
  region: string;
  settings: HuntSettings;
  rules: HuntRules;
  /** The species that the player wants to take. */
  wanted: Taxon[];
  /** Birds that can come by: the wanted ones, and others that have no season. */
  cards: HuntCard[];
  deck: Deck;
  /** Photos that the player saw lately, in any mode. */
  recent: ReadonlySet<string>;
  /** Whether typing suggests a name once the letters fit a single bird. */
  suggestNames: boolean;
}

export interface HuntOptions {
  region: string;
  player: Player;
  suggestNames?: boolean;
}

/** What a perfect hunt with these settings and this many birds in a full bag is worth. */
export function valueOf(limit: number, settings: HuntSettings): number {
  return perfectHunt(limit, { ...settings, limits: toLimits(settings) });
}

/**
 * The birds that a hunt in these flyways draws from, in all packs. Packs name only look-alikes
 * within the pack, but a hunter can take a grebe for a teal, so the hunt uses the whole collection.
 */
export function buildHuntDeck(
  manifests: readonly PackManifest[],
  flyways: string[],
  collection: readonly Taxon[],
): Deck {
  const packs = manifests.map(({ pack }) => pack.id);
  const deck = buildDeck(manifests, { flyways, packs, distantLookAlikes: false });
  const full = new Map(collection.map((taxon) => [taxon.id, taxon]));
  return {
    ...deck,
    taxa: deck.taxa.map(({ taxon, weight }) => ({ taxon: full.get(taxon.id) ?? taxon, weight })),
  };
}

/** With fewer look-alikes without a season than this, the other birds without one come by too. */
const fewestClosed = 5;
/** How many times as often the look-alikes come by then. */
const alikeWeight = 4;
/** A species does not come back within this many birds while there are others. */
const breakBetween = 3;

export function planHunt(
  deck: Deck,
  rules: HuntRules,
  settings: HuntSettings,
  { region, player, suggestNames = false }: HuntOptions,
): Hunt {
  const all = listHuntCards(deck, rules);
  const own = all.filter(({ taxon }) => settings.bags.includes(findBag(rules, taxon.id)?.id ?? ''));
  const wanted = listTaxa(own);
  const ownIds = new Set(wanted.map(({ id }) => id));
  // Birds that are legal, but that the player did not come for, would only be confusing.
  const closed = all.filter(
    ({ bird }) => !ownIds.has(bird.taxon) && findViolation(rules, [], bird) !== null,
  );
  const isAlike = ({ taxon }: HuntCard) =>
    wanted.some(
      (other) =>
        other.group === taxon.group ||
        other.lookAlikes.includes(taxon.id) ||
        taxon.lookAlikes.includes(other.id),
    );
  const alike = closed.filter(isAlike);
  const strangers = closed.filter((entry) => !isAlike(entry));
  const isShort = listTaxa(alike).length < fewestClosed;
  const limit = countLimit(rules, wanted);
  return {
    id: crypto.randomUUID(),
    region,
    settings,
    rules,
    wanted,
    cards: [
      ...own,
      // The rare ones are the ones to know, so all birds without a season are as likely (D-002).
      ...alike.map((entry) => ({ ...entry, weight: alikeWeight })),
      ...(isShort ? strangers.map((entry) => ({ ...entry, weight: 1 })) : []),
    ],
    limit,
    value: valueOf(limit, settings),
    badShotCost: settings.badShotCost,
    deck,
    recent: findRecentPhotos(player),
    suggestNames,
  };
}

/** One bird that came by, before the player decides. */
export interface HuntTurn {
  question: Question;
  bird: HuntedBird;
  /** Why the bird is not legal, or null when it is. */
  violation: Violation | null;
  /** Whether holding on it is fine even when it is legal, because hardly anyone could name it. */
  isUnclear: boolean;
}

export interface HuntedCard extends HuntTurn {
  /** Null when time ran out, which counts as holding. */
  action: 'fire' | 'hold' | null;
  /** What the player named the bird after the shot, or null when they were not asked. */
  response: Response | null;
}

/** The birds that count toward the limits. Only legal ones are ever put in the bag. */
export function listBag(past: readonly HuntedCard[]): HuntedCard[] {
  return past.filter(({ action, violation }) => action === 'fire' && !violation);
}

type NamingRule = Pick<HuntSettings, 'strictNaming'>;

export function isMisnamed({ question, response }: HuntedCard): boolean {
  return response !== null && response.species?.id !== question.taxon.id;
}

export function isBadShot(hunted: HuntedCard, { strictNaming }: NamingRule): boolean {
  if (hunted.action !== 'fire') return false;
  return hunted.violation !== null || (strictNaming && isMisnamed(hunted));
}

/** Whether the player let a bird go that they should have taken. */
export function isPassedUp({ action, violation, isUnclear }: HuntedCard): boolean {
  return action !== 'fire' && violation === null && !isUnclear;
}

export function tally(past: readonly HuntedCard[], naming: NamingRule): HuntTally {
  const bag = listBag(past);
  return {
    legal: bag.length + past.filter(isPassedUp).length,
    taken: bag.length,
    misnamed: bag.filter(isMisnamed).length,
    badShots: past.filter((hunted) => isBadShot(hunted, naming)).length,
  };
}

export function scoreOf(
  hunt: HuntStakes & Pick<Hunt, 'settings'>,
  past: readonly HuntedCard[],
): number {
  return scoreHunt(tally(past, hunt.settings), hunt);
}

/** How many of the birds that come by are not legal. */
export const illegalShare = 0.3;

/** Below this chance that the typical player can name the bird in the photo, it is unclear. */
const unclearChance = 0.5;
/** How the typical player is defined, without any time limit. */
const plainNaming: Asked = { subject: 'species', way: 'same-group' };

/** Whether hardly anyone could tell what the photo shows, however long they look. */
export function isUnclear(card: EngineCard, corrections: Corrections): boolean {
  const { value } = rateDifficulty(card, plainNaming, corrections);
  return typicalChanceAt(value, 4, corrections) < unclearChance;
}

interface DrawOptions {
  /** Photos that did not load. */
  skipped?: readonly string[];
  random?: Random;
}

/**
 * The next bird, or null when there are no more photos. A bird can be out of season, or its limit
 * can be reached. Both happen, so that knowing the birds and keeping count both matter.
 */
export function drawTurn(
  hunt: Hunt,
  past: readonly HuntedCard[],
  { skipped = [], random = Math.random }: DrawOptions = {},
): HuntTurn | null {
  const { cards, rules, deck, recent, settings, suggestNames } = hunt;
  const seen = new Set([...skipped, ...past.map(({ question }) => question.card.photo)]);
  const taken = listBag(past).map(({ bird }) => bird);
  const left = cards
    .filter(({ card }) => !seen.has(card.photo))
    .map((entry) => ({ entry, violation: findViolation(rules, taken, entry.bird) }));

  const legal = left.filter(({ violation }) => violation === null);
  const closed = left.filter(({ entry }) => findViolation(rules, [], entry.bird) !== null);
  const full = left.filter((candidate) => candidate.violation && !closed.includes(candidate));
  const pick = (first: typeof left, second: typeof left, share: number) =>
    second.length === 0 || (first.length > 0 && random() < share) ? first : second;
  const pool = pick(pick(closed, full, 0.5), legal, illegalShare);

  // The species first, by how common it is, so that many photos of a bird do not make it common.
  const species = [
    ...new Map(pool.map(({ entry: { taxon, weight } }) => [taxon.id, { weight, taxon }])).values(),
  ];
  const justSeen = past.slice(-breakBetween).map(({ bird }) => bird.taxon);
  const others = species.filter(({ taxon }) => !justSeen.includes(taxon.id));
  const chosen = pickWeighted(others.length > 0 ? others : species, random);
  const own = pool.filter(({ entry }) => entry.taxon.id === chosen?.taxon.id);
  const fresh = own.filter(({ entry }) => !recent.has(entry.card.photo));
  const candidates = fresh.length > 0 ? fresh : own;
  const drawn = candidates[Math.floor(random() * candidates.length)];
  if (!drawn) return null;

  const { entry, violation } = drawn;
  const { naming } = settings;
  const choices =
    naming === 'choices' ? drawChoices(entry.taxon, 'look-alikes', nameChoices, deck, random) : [];
  const way =
    naming === 'choices' ? 'look-alikes' : suggestNames ? 'typed-with-suggestions' : 'typed';
  const asked: Asked[] =
    naming === 'none' ? [] : [{ subject: 'species', way, limits: toLimits(settings) }];
  return {
    question: buildQuestion(entry, asked, choices, deck.corrections),
    bird: entry.bird,
    violation,
    isUnclear: isUnclear(entry.card, deck.corrections),
  };
}

export const huntEnds = ['full-bag', 'last-bird', 'bad-shot', 'no-birds', 'went-home'] as const;
/**
 * How a hunt ended: with a full bag, after the number of birds that the player chose, after a bad
 * shot in a strict hunt, because no photos were left, or because the player went home.
 */
export type HuntEnd = (typeof huntEnds)[number];

/** How the hunt is over, or null while it goes on. */
export function findEnd(
  { rules, wanted, settings }: Hunt,
  past: readonly HuntedCard[],
): HuntEnd | null {
  if (settings.strict && past.some((hunted) => isBadShot(hunted, settings))) return 'bad-shot';
  const taken = listBag(past).map(({ bird }) => bird);
  if (isBagFull(rules, taken, wanted)) return 'full-bag';
  return settings.length !== null && past.length >= settings.length ? 'last-bird' : null;
}
