import type { PackManifest, Photo, Source, Taxon } from '../content/schema';

export interface CreditedPhoto {
  photo: Photo;
  /** Whether any card shows only a part of it. The licenses ask to say so. */
  cropped: boolean;
}

export interface SpeciesCredits {
  taxon: Taxon;
  photos: CreditedPhoto[];
}

export interface Credits {
  /** Every species with photos, by name. */
  species: SpeciesCredits[];
  /** What the flyway ranges are based on, by title. */
  sources: Source[];
}

/** Everyone whose work is in the packs. Photos and sources that packs share are listed once. */
export function listCredits(manifests: readonly PackManifest[]): Credits {
  const taxa = new Map(manifests.flatMap((manifest) => manifest.taxa).map((t) => [t.id, t]));
  const photos = new Map(manifests.flatMap((manifest) => manifest.photos).map((p) => [p.id, p]));
  const sources = new Map(manifests.flatMap((manifest) => manifest.sources).map((s) => [s.id, s]));
  const cropped = new Set(
    manifests.flatMap(({ cards }) => cards.filter(({ crop }) => crop).map(({ photo }) => photo)),
  );
  return {
    species: [...taxa.values()]
      .map((taxon) => ({
        taxon,
        photos: [...photos.values()]
          .filter((photo) => photo.taxon === taxon.id)
          .map((photo) => ({ photo, cropped: cropped.has(photo.id) })),
      }))
      .filter((entry) => entry.photos.length > 0)
      .sort((a, b) => a.taxon.commonName.localeCompare(b.taxon.commonName)),
    sources: [...sources.values()].sort((a, b) => a.title.localeCompare(b.title)),
  };
}
