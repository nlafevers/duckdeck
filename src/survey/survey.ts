import type { Card, Taxon } from '../content/schema';
import { readTraits, sexesLookAlike } from '../content/traits';
import type { Limits, SpeciesWay } from '../engine/difficulty';
import { findRecentPhotos } from '../engine/learning-round';
import type { Player } from '../engine/player';
import { photoTimes, type PhotoTime } from '../challenge/challenge';
import { listDeckCards, type Deck, type DeckCard } from '../game/deck';
import { isUnclear } from '../hunt/hunt';
import { drawChoices } from '../game/question';
import { pickWeighted, type Random } from '../game/random';
import {
  addCounts,
  perfectReport,
  scoreSurvey,
  sumCounts,
  type Comparison,
  type CountKind,
  type Counts,
  type SurveyDifficulty,
} from './survey-score';

/*
 * A survey in Survey Challenge Mode (DESIGN.md §2.7, D-092). Photos go by one after another, and
 * then the player reports which birds were there, and how many.
 */

/** In photos. */
export const surveyLengths = [5, 10, 20] as const;
export type SurveyLength = (typeof surveyLengths)[number];

/** How the player says which birds were there: from a list with look-alikes, or by typing. */
export const surveyNamings = ['list', 'typed'] as const;
export type SurveyNaming = (typeof surveyNamings)[number];

export { photoTimes };

export interface SurveySettings {
  length: SurveyLength;
  /** How long each photo shows. */
  photoTime: PhotoTime;
  naming: SurveyNaming;
  /** Whether to count drakes and hens apart. */
  sexes: boolean;
}

export const defaultSurvey: SurveySettings = {
  length: 10,
  photoTime: null,
  naming: 'list',
  sexes: false,
};

/** What the player counts for a species. Drakes and hens only where they look different. */
export function listCountKinds(
  taxon: Pick<Taxon, 'group'>,
  { sexes }: Pick<SurveySettings, 'sexes'>,
): CountKind[] {
  return sexes && !sexesLookAlike(taxon) ? ['drakes', 'hens'] : ['birds'];
}

/** One photo of a survey, and what it shows. */
export interface SurveyPhoto extends DeckCard {
  counts: Counts;
  /** Whether the player has to tell drakes from hens in it. */
  asksSex: boolean;
}

/** The birds on a card, or null when that is not certain enough to ask. */
function countBirds(
  { taxon, card }: DeckCard,
  { birds, drakes }: Pick<Card, 'birds' | 'drakes'>,
  asksSex: boolean,
): Counts | null {
  if (birds === undefined) return null;
  if (!asksSex) return { birds };
  if (drakes !== undefined) return { drakes, hens: birds - drakes };
  const { sex } = readTraits(card.tags, taxon);
  if (sex === undefined) return null;
  return sex === 'drake' ? { drakes: birds, hens: 0 } : { drakes: 0, hens: birds };
}

/** Every card that a survey with these settings can show. */
export function listSurveyPhotos(
  deck: Deck,
  settings: Pick<SurveySettings, 'sexes'>,
): SurveyPhoto[] {
  return listDeckCards(deck).flatMap((entry) => {
    const own = entry.source.cards.find(({ id }) => id === entry.card.id);
    const asksSex = listCountKinds(entry.taxon, settings).includes('drakes');
    const counts = own ? countBirds(entry, own, asksSex) : null;
    // Hardly anyone could name such a bird, so it would only be bad luck.
    if (!counts || isUnclear(entry.card, deck.corrections)) return [];
    return [{ ...entry, counts, asksSex }];
  });
}

/** How many photos a survey needs, at least, and of how many species. */
const fewestPhotos = 5;
const fewestSpecies = 2;

export function isSurveyable(photos: readonly SurveyPhoto[]): boolean {
  return (
    new Set(photos.map(({ card }) => card.photo)).size >= fewestPhotos &&
    new Set(photos.map(({ taxon }) => taxon.id)).size >= fewestSpecies
  );
}

export interface Survey {
  id: string;
  settings: SurveySettings;
  /** In the order in which they go by. */
  photos: SurveyPhoto[];
  /** Whether typing suggests a name once the letters fit a single bird. */
  suggestNames: boolean;
}

export interface SurveyOptions {
  player: Player;
  suggestNames?: boolean;
  random?: Random;
}

/** How often a species that already came by comes back, so that there is something to add up. */
export const returnShare = 0.5;
/** How often a photo with several birds is shown, for species that have some. */
export const flockShare = 0.4;

/** Draws the photos of a survey. When there are too few, it is shorter than the player chose. */
export function planSurvey(
  deck: Deck,
  settings: SurveySettings,
  { player, suggestNames = false, random = Math.random }: SurveyOptions,
): Survey {
  const recent = findRecentPhotos(player);
  const weights = new Map(deck.taxa.map(({ taxon, weight }) => [taxon.id, weight]));
  let left = listSurveyPhotos(deck, settings);
  const photos: SurveyPhoto[] = [];

  while (photos.length < settings.length && left.length > 0) {
    // The species first, by how common it is, so that many photos of a bird do not make it common.
    const species = [...new Set(left.map(({ taxon }) => taxon.id))].map((id) => ({
      id,
      weight: weights.get(id) ?? 1,
    }));
    const met = new Set(photos.map(({ taxon }) => taxon.id));
    const known = species.filter(({ id }) => met.has(id));
    const others = species.filter(({ id }) => !met.has(id));
    const isBack = others.length === 0 || (known.length > 0 && random() < returnShare);
    const chosen = pickWeighted(isBack ? known : others, random);

    const own = left.filter(({ taxon }) => taxon.id === chosen?.id);
    const wantsFlock = random() < flockShare;
    const sized = own.filter(({ counts }) => sumCounts(counts) > 1 === wantsFlock);
    const fitting = sized.length > 0 ? sized : own;
    const fresh = fitting.filter(({ card }) => !recent.has(card.photo));
    const candidates = fresh.length > 0 ? fresh : fitting;
    const drawn = candidates[Math.floor(random() * candidates.length)];
    if (!drawn) break;
    photos.push(drawn);
    left = left.filter(({ card }) => card.photo !== drawn.card.photo);
  }
  return { id: crypto.randomUUID(), settings, photos, suggestNames };
}

/** With fewer birds in the list than this, it would give too much away. */
const fewestListed = 6;

/**
 * The birds to choose from in a report: the ones that were there, and as many look-alikes, in the
 * order of their names.
 */
export function drawList(
  seen: readonly SurveyPhoto[],
  deck: Pick<Deck, 'taxa' | 'distantLookAlikes'>,
  random: Random = Math.random,
): Taxon[] {
  const present = new Map(seen.map(({ taxon }) => [taxon.id, taxon]));
  const listed = new Map(present);
  const wanted = Math.max(fewestListed, present.size * 2);
  for (const extra of [1, 2, 3, 4, 5]) {
    for (const taxon of present.values()) {
      if (listed.size >= wanted) break;
      const choices = drawChoices(taxon, 'look-alikes', extra + 1, deck, random);
      const added = choices.find(({ id }) => !listed.has(id));
      if (added) listed.set(added.id, added);
    }
  }
  return [...listed.values()].sort((a, b) => a.commonName.localeCompare(b.commonName));
}

export type ReportedTaxon = Pick<Taxon, 'id' | 'commonName'>;

/** What the player says was there: one entry per species. */
export type SurveyReport = readonly { taxon: ReportedTaxon; counts: Counts }[];

export interface SurveyLine extends Comparison {
  taxon: ReportedTaxon;
}

/** The species that were there or that the player reported, with both numbers, by name. */
export function compareReport(seen: readonly SurveyPhoto[], report: SurveyReport): SurveyLine[] {
  const lines = new Map<string, SurveyLine>();
  for (const { taxon, counts } of seen) {
    const earlier = lines.get(taxon.id)?.seen ?? {};
    lines.set(taxon.id, { taxon, seen: addCounts(earlier, counts), reported: {} });
  }
  for (const { taxon, counts } of report) {
    if (sumCounts(counts) === 0) continue;
    const there = lines.get(taxon.id)?.seen ?? {};
    lines.set(taxon.id, { taxon, seen: there, reported: counts });
  }
  return [...lines.values()].sort((a, b) => a.taxon.commonName.localeCompare(b.taxon.commonName));
}

export function toLimits({ photoTime }: Pick<SurveySettings, 'photoTime'>): Limits {
  return { answerMs: null, photoMs: photoTime === null ? null : photoTime * 1000 };
}

/** How the player names the birds of a survey. */
export function wayOf({
  settings,
  suggestNames,
}: Pick<Survey, 'settings' | 'suggestNames'>): SpeciesWay {
  if (settings.naming === 'list') return 'look-alikes';
  return suggestNames ? 'typed-with-suggestions' : 'typed';
}

/** What a report without a mistake about these photos is worth. */
export function valueOf(
  survey: Pick<Survey, 'settings' | 'suggestNames'>,
  photos: readonly Pick<SurveyPhoto, 'asksSex'>[],
): number {
  const difficulty: SurveyDifficulty = { way: wayOf(survey), limits: toLimits(survey.settings) };
  return perfectReport(photos, difficulty);
}

/** The most that a survey can be worth, which is when it shows as many ducks as it can. */
export function highestValue(
  survey: Pick<Survey, 'settings' | 'suggestNames'>,
  photos: readonly SurveyPhoto[],
): number {
  const distinct = [...new Map(photos.map((photo) => [photo.card.photo, photo])).values()];
  const hardest = distinct.sort((a, b) => Number(b.asksSex) - Number(a.asksSex));
  return valueOf(survey, hardest.slice(0, survey.settings.length));
}

/** A survey that the player has reported on. */
export interface FiledSurvey {
  survey: Survey;
  /** The photos that the player saw. Fewer than planned when they reported early. */
  seen: readonly SurveyPhoto[];
  /** The birds that the player could choose from. Empty when they typed. */
  list: readonly Taxon[];
  lines: readonly SurveyLine[];
  value: number;
  score: number;
}

export function fileReport(
  survey: Survey,
  seen: readonly SurveyPhoto[],
  list: readonly Taxon[],
  report: SurveyReport,
): FiledSurvey {
  const lines = compareReport(seen, report);
  const value = valueOf(survey, seen);
  return { survey, seen, list, lines, value, score: scoreSurvey(lines, value) };
}

/** Whether the player missed a species altogether. */
export function isMissed({ seen, reported }: Comparison): boolean {
  return sumCounts(seen) > 0 && sumCounts(reported) === 0;
}
