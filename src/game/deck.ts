import type { Abundance, Card, PackManifest, Photo, Taxon } from '../content/schema';
import type { Filters } from './filters';

/**
 * How often a species is drawn. Rare birds stay frequent enough to practice, because several of
 * them are protected look-alikes that hunters must recognize.
 */
const abundanceWeights: Record<Abundance, number> = { common: 4, uncommon: 2, rare: 1 };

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
  };
}
