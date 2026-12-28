import type { Abundance, Card, PackManifest, Photo, Taxon } from '../content/schema';
import { toCorrections } from '../engine/corrections';
import type { Corrections, EngineCard } from '../engine/difficulty';
import type { Filters } from './filters';

/**
 * How often a species is drawn. Rare birds stay frequent enough to practice, because several of
 * them are protected look-alikes that hunters must recognize.
 */
export const abundanceWeights: Record<Abundance, number> = { common: 4, uncommon: 2, rare: 1 };

export interface DeckTaxon {
  taxon: Taxon;
  weight: number;
}

export interface DeckPhoto {
  photo: Photo;
  cards: Card[];
  /** The pack the photo came from, and that pack's version. */
  pack: string;
  packVersion: string;
}

/** The species and photos that the player's filters leave to draw from. */
export interface Deck {
  /** Includes species without photos, which can still be answer choices. */
  taxa: DeckTaxon[];
  photos: DeckPhoto[];
  /**
   * Species from outside the selected flyways that may be a wrong answer for the species they
   * resemble. Empty unless the player asks for them.
   */
  distantLookAlikes: Taxon[];
  /** What many players' answers changed about the first guesses of difficulty. */
  corrections: Corrections;
}

export function buildDeck(manifests: readonly PackManifest[], filters: Filters): Deck {
  const selected = manifests.filter(({ pack }) => filters.packs.includes(pack.id));
  const taxa = new Map<string, DeckTaxon>();
  const photos = new Map<string, DeckPhoto>();

  // A species or photo that is in several packs counts once.
  for (const manifest of selected) {
    for (const taxon of manifest.taxa) {
      // A species is as common as in the selected flyway where it is most common.
      const weights = manifest.taxonRegions
        .filter((record) => record.taxon === taxon.id && filters.flyways.includes(record.region))
        .map(({ abundance }) => abundanceWeights[abundance]);
      if (weights.length > 0) taxa.set(taxon.id, { taxon, weight: Math.max(...weights) });
    }
    for (const photo of manifest.photos) {
      const cards = manifest.cards.filter((card) => card.photo === photo.id);
      if (!taxa.has(photo.taxon) || cards.length === 0 || photos.has(photo.id)) continue;
      photos.set(photo.id, {
        photo,
        cards,
        pack: manifest.pack.id,
        packVersion: manifest.version,
      });
    }
  }

  const distantLookAlikes = new Map<string, Taxon>();
  if (filters.distantLookAlikes) {
    for (const taxon of selected.flatMap((manifest) => manifest.taxa)) {
      const resemblesDeck = taxon.lookAlikes.some((id) => taxa.has(id));
      if (!taxa.has(taxon.id) && resemblesDeck) distantLookAlikes.set(taxon.id, taxon);
    }
  }

  return {
    taxa: [...taxa.values()],
    photos: [...photos.values()],
    distantLookAlikes: [...distantLookAlikes.values()],
    corrections: listCorrections(manifests),
  };
}

/** Without new photos, for the modes where a photo's difficulty decides about points (D-107). */
export function onlyTested(deck: Deck): Deck {
  return { ...deck, photos: deck.photos.filter(({ photo }) => !photo.isNew) };
}

/** The worked-out difficulties that come with the packs. */
export function listCorrections(manifests: readonly PackManifest[]): Corrections {
  return toCorrections(manifests.map(({ difficulty }) => difficulty));
}

export function toEngineCard({ id, crop }: Card, photo: Photo, taxon: Taxon): EngineCard {
  return { id, photo: photo.id, taxon, tags: photo.tags, crop };
}

/** A card with everything that the game and the engine need to know about it. */
export interface DeckCard {
  card: EngineCard;
  source: DeckPhoto;
  taxon: Taxon;
}

/** Every card that a round can draw from the deck. */
export function listDeckCards({ taxa, photos }: Pick<Deck, 'taxa' | 'photos'>): DeckCard[] {
  const birds = new Map(taxa.map(({ taxon }) => [taxon.id, taxon]));
  return photos.flatMap((source) => {
    const taxon = birds.get(source.photo.taxon);
    if (!taxon) return [];
    return source.cards.map((card) => ({
      card: toEngineCard(card, source.photo, taxon),
      source,
      taxon,
    }));
  });
}

/** Every card of the packs, by ID, whatever the player's filters are. */
export function listEngineCards(
  manifests: readonly Pick<PackManifest, 'taxa' | 'photos' | 'cards'>[],
): Map<string, EngineCard> {
  const taxa = new Map(manifests.flatMap((manifest) => manifest.taxa).map((t) => [t.id, t]));
  const photos = new Map(manifests.flatMap((manifest) => manifest.photos).map((p) => [p.id, p]));
  return new Map(
    manifests
      .flatMap(({ cards }) => cards)
      .flatMap((card) => {
        const photo = photos.get(card.photo);
        const taxon = photo && taxa.get(photo.taxon);
        return taxon ? [[card.id, toEngineCard(card, photo, taxon)] as const] : [];
      }),
  );
}
