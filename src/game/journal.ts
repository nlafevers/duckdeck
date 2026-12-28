import type {
  PackManifest,
  Photo,
  PhotoTags,
  Region,
  SpeciesGroup,
  Taxon,
} from '../content/schema';
import { readTraits, sexesLookAlike, type TraitTaxon } from '../content/traits';
import { namedSpecies, type Attempt } from './attempt';

/* The field journal: what the player has mastered (DESIGN.md §2.4, D-035, D-110). */

/** A species streak starts to show after this many right answers in a row. */
export const streakStart = 5;

/** A category is finished with right answers on this many photos, without a miss in between. */
export const photosPerCategory = 3;

export type Category =
  | 'drake-water'
  | 'drake-flight'
  | 'hen-water'
  | 'hen-flight'
  | 'eclipse'
  | 'young'
  | 'adult-water'
  | 'adult-ground'
  | 'adult-flight';

export const categoryNames: Record<Category, string> = {
  'drake-water': 'Drakes on the water',
  'drake-flight': 'Drakes in flight',
  'hen-water': 'Hens on the water',
  'hen-flight': 'Hens in flight',
  eclipse: 'Drakes in eclipse plumage',
  young: 'Young birds',
  'adult-water': 'Adults on the water',
  'adult-ground': 'Adults on land or water',
  'adult-flight': 'Adults in flight',
};

/**
 * Groups that players mostly meet on the water. The other birds whose sexes look alike, such as
 * cranes, rails, and cormorants, are often on land or on a perch, so for them land and water count
 * as one (D-079, D-087, D-088).
 */
const waterGroups: readonly SpeciesGroup[] = [
  'whistling-duck',
  'goose',
  'swan',
  'loon',
  'grebe',
  'auk',
];

/** The kinds of photos that the player has to know to master a species. */
export function categoriesOf(taxon: TraitTaxon): Category[] {
  if (sexesLookAlike(taxon)) {
    const settled = waterGroups.includes(taxon.group) ? 'adult-water' : 'adult-ground';
    return [settled, 'adult-flight', 'young'];
  }
  const all: Category[] = [
    'drake-water',
    'drake-flight',
    'hen-water',
    'hen-flight',
    'eclipse',
    'young',
  ];
  return taxon.hasEclipse ? all : all.filter((category) => category !== 'eclipse');
}

/** The category that a photo counts toward, or null when its tags do not settle it. */
export function categorize(tags: PhotoTags, taxon: TraitTaxon): Category | null {
  const { sex, age, eclipse } = readTraits(tags, taxon);
  if (age === 'young') return 'young';
  if (age !== 'adult') return null;
  const { pose } = tags;
  const place = pose === 'swimming' ? 'water' : pose === 'flying' ? 'flight' : null;
  if (sexesLookAlike(taxon)) {
    if (waterGroups.includes(taxon.group) || place === 'flight') return place && `adult-${place}`;
    return place === 'water' || pose === 'standing' ? 'adult-ground' : null;
  }
  if (sex === 'drake' && eclipse === 'yes') return 'eclipse';
  // A drake in neither plumage, such as one still molting, counts toward no category.
  if (sex === 'drake' && taxon.hasEclipse && eclipse === undefined) return null;
  return sex === undefined ? null : place && `${sex}-${place}`;
}

export interface PhotoGap {
  category: Category;
  /** How many more photos it takes to finish the category. */
  missing: number;
}

/** The kinds of photos that a species has too few of to be mastered. */
export function listPhotoGaps(
  photos: readonly Pick<Photo, 'tags'>[],
  taxon: TraitTaxon,
): PhotoGap[] {
  return categoriesOf(taxon)
    .map((category) => {
      const suitable = photos.filter(({ tags }) => categorize(tags, taxon) === category);
      return { category, missing: photosPerCategory - suitable.length };
    })
    .filter(({ missing }) => missing > 0);
}

export interface SpeciesRecord {
  /** Right answers in a row, up to the latest one. */
  streak: number;
  /**
   * IDs of the photos the player got right since the last miss, by category. A finished category
   * keeps its photos (D-110).
   */
  known: ReadonlyMap<Category, ReadonlySet<string>>;
}

/** What the answer log says about each species the player has met, by taxon ID. */
export type SpeciesRecords = ReadonlyMap<string, SpeciesRecord>;

interface OpenRecord {
  streak: number;
  known: Map<Category, Set<string>>;
}

export function recordSpecies(
  attempts: readonly Attempt[],
  manifests: readonly PackManifest[],
): SpeciesRecords {
  const taxa = new Map(manifests.flatMap((manifest) => manifest.taxa).map((t) => [t.id, t]));
  const photos = new Map(manifests.flatMap((manifest) => manifest.photos).map((p) => [p.id, p]));
  const cards = new Map(manifests.flatMap((manifest) => manifest.cards).map((c) => [c.id, c]));

  const records = new Map<string, OpenRecord>();
  for (const attempt of attempts) {
    const record: OpenRecord = records.get(attempt.taxon) ?? { streak: 0, known: new Map() };
    records.set(attempt.taxon, record);
    const isRight = namedSpecies(attempt);
    record.streak = isRight ? record.streak + 1 : 0;

    const taxon = taxa.get(attempt.taxon);
    const photo = photos.get(cards.get(attempt.card)?.photo ?? '');
    const category = taxon && photo && categorize(photo.tags, taxon);
    if (!category) continue;
    const known = record.known.get(category) ?? new Set<string>();
    if (known.size >= photosPerCategory) continue;
    if (isRight) known.add(photo.id);
    else known.clear();
    record.known.set(category, known);
  }
  return records;
}

/** What the player has earned for good. It is saved, so that new content never takes it away. */
export interface Awards {
  /** Taxon IDs. */
  mastered: string[];
  /** One per species group and flyway, as `badgeId` names them. */
  badges: string[];
  /** IDs of the look-alike groups that the player told apart in ID Challenge Mode. */
  lookAlikeGroups: string[];
}

export const noAwards: Awards = { mastered: [], badges: [], lookAlikeGroups: [] };

export function badgeId(flyway: string, group: SpeciesGroup): string {
  return `${flyway}/${group}`;
}

/** A species group in one flyway. Mastering all of its species there earns the badge. */
export interface Badge {
  id: string;
  group: SpeciesGroup;
  flyway: Region;
  species: string[];
}

/** Every badge that the packs offer. */
export function listBadges(manifests: readonly PackManifest[]): Badge[] {
  const badges = new Map<string, Badge>();
  for (const { regionSets, taxa, taxonRegions } of manifests) {
    const groups = new Map(taxa.map(({ id, group }) => [id, group]));
    for (const flyway of regionSets.flatMap(({ regions }) => regions)) {
      if (flyway.kind !== 'flyway') continue;
      for (const { taxon, region } of taxonRegions) {
        const group = groups.get(taxon);
        if (region !== flyway.id || !group) continue;
        const id = badgeId(flyway.id, group);
        const badge = badges.get(id) ?? { id, group, flyway, species: [] };
        badges.set(id, badge);
        if (!badge.species.includes(taxon)) badge.species.push(taxon);
      }
    }
  }
  return [...badges.values()];
}

/** The awards after answers in learning mode: those earned before, and those the answers show. */
export function updateAwards(
  earlier: Awards,
  records: SpeciesRecords,
  manifests: readonly PackManifest[],
): Awards {
  const mastered = new Set(earlier.mastered);
  for (const taxon of manifests.flatMap(({ taxa }) => taxa)) {
    const known = records.get(taxon.id)?.known;
    const isKnown = categoriesOf(taxon).every(
      (category) => (known?.get(category)?.size ?? 0) >= photosPerCategory,
    );
    if (isKnown) mastered.add(taxon.id);
  }
  const badges = new Set(earlier.badges);
  for (const { id, species } of listBadges(manifests)) {
    if (species.every((taxon) => mastered.has(taxon))) badges.add(id);
  }
  return { ...earlier, mastered: [...mastered], badges: [...badges] };
}

export interface JournalSpecies {
  taxon: Taxon;
  mastered: boolean;
  streak: number;
  /** How many photos the player knows in each category, up to the number needed. */
  categories: { category: Category; known: number }[];
  /** Whether the packs have enough photos to master the species. */
  hasEnoughPhotos: boolean;
}

export interface JournalGroup {
  group: SpeciesGroup;
  species: JournalSpecies[];
  badges: { flyway: Region; mastered: number; total: number; earned: boolean }[];
}

/** Every species that the packs have photos of, by group. */
export function listJournal(
  manifests: readonly PackManifest[],
  records: SpeciesRecords,
  awards: Awards,
): JournalGroup[] {
  const photos = manifests.flatMap((manifest) => manifest.photos);
  const taxa = new Map(manifests.flatMap((manifest) => manifest.taxa).map((t) => [t.id, t]));
  const groups = new Map<SpeciesGroup, JournalSpecies[]>();

  for (const taxon of taxa.values()) {
    const own = photos.filter((photo) => photo.taxon === taxon.id);
    if (own.length === 0) continue;
    const record = records.get(taxon.id);
    const categories = categoriesOf(taxon);
    const species = groups.get(taxon.group) ?? [];
    groups.set(taxon.group, species);
    species.push({
      taxon,
      mastered: awards.mastered.includes(taxon.id),
      streak: record?.streak ?? 0,
      categories: categories.map((category) => ({
        category,
        known: Math.min(photosPerCategory, record?.known.get(category)?.size ?? 0),
      })),
      hasEnoughPhotos: listPhotoGaps(own, taxon).length === 0,
    });
  }

  const badges = listBadges(manifests);
  return [...groups].map(([group, species]) => ({
    group,
    species,
    badges: badges
      .filter((badge) => badge.group === group)
      .map(({ id, flyway, species: needed }) => ({
        flyway,
        mastered: needed.filter((taxon) => awards.mastered.includes(taxon)).length,
        total: needed.length,
        earned: awards.badges.includes(id),
      })),
  }));
}
