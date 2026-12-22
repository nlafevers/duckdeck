import type { PackManifest, SpeciesGroup, Taxon } from '../content/schema';
import type { Attempt } from './attempt';
import type { Deck } from './deck';

/* The field journal: which species the player has mastered (DESIGN.md §2.4, D-035). */

/** A species is mastered with this many right answers among the last few. */
export const recentCount = 5;
const rightNeeded = 4;

/** Right answers must cover this many photos, so that the player knows the bird, not one photo. */
const photosNeeded = 3;

export interface SpeciesRecord {
  /** Once mastered, a species stays in the journal. */
  mastered: boolean;
  /** The latest results, oldest first. */
  recent: readonly boolean[];
}

/** What the answer log says about each species the player has met, by taxon ID. */
export type SpeciesRecords = ReadonlyMap<string, SpeciesRecord>;

export function recordSpecies(
  attempts: readonly Attempt[],
  manifests: readonly PackManifest[],
): SpeciesRecords {
  const photoOfCard = new Map<string, string>();
  const photosOfTaxon = new Map<string, Set<string>>();
  for (const { cards, photos } of manifests) {
    for (const { id, photo } of cards) photoOfCard.set(id, photo);
    for (const { id, taxon } of photos) {
      photosOfTaxon.set(taxon, (photosOfTaxon.get(taxon) ?? new Set()).add(id));
    }
  }

  const records = new Map<string, SpeciesRecord>();
  const rightPhotos = new Map<string, Set<string>>();
  for (const { card, taxon, correct } of attempts) {
    const photo = photoOfCard.get(card);
    if (photo === undefined) continue;
    const right = rightPhotos.get(taxon) ?? new Set();
    rightPhotos.set(taxon, right);
    if (correct) right.add(photo);

    const earlier = records.get(taxon);
    const recent = [...(earlier?.recent ?? []), correct].slice(-recentCount);
    const needed = Math.min(photosNeeded, photosOfTaxon.get(taxon)?.size ?? 0);
    const mastered =
      earlier?.mastered === true ||
      (recent.length === recentCount &&
        recent.filter(Boolean).length >= rightNeeded &&
        right.size >= needed);
    records.set(taxon, { mastered, recent });
  }
  return records;
}

export interface JournalGroup {
  group: SpeciesGroup;
  species: { taxon: Taxon; record: SpeciesRecord | undefined }[];
  masteredCount: number;
  /** Earned by mastering every species of the group that the player's choices include. */
  hasBadge: boolean;
}

/** The species that the player's flyways and packs have photos of, by group. */
export function listJournal(deck: Deck, records: SpeciesRecords): JournalGroup[] {
  const withPhotos = new Set(deck.photos.map(({ photo }) => photo.taxon));
  const groups = new Map<SpeciesGroup, JournalGroup['species']>();
  for (const { taxon } of deck.taxa) {
    if (!withPhotos.has(taxon.id)) continue;
    const species = groups.get(taxon.group) ?? [];
    species.push({ taxon, record: records.get(taxon.id) });
    groups.set(taxon.group, species);
  }
  return [...groups].map(([group, species]) => {
    const masteredCount = species.filter(({ record }) => record?.mastered).length;
    return { group, species, masteredCount, hasBadge: masteredCount === species.length };
  });
}
