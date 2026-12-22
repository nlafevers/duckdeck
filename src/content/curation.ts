import { rateCard } from './rating';
import type { Card, CuratedPhoto, Curation, Photo, Taxon } from './schema';

export function toPhotos({ taxon, photos }: Curation): Photo[] {
  return photos.map((curated) => {
    const photo: Photo & Partial<Pick<CuratedPhoto, 'crops'>> = { ...curated, taxon };
    delete photo.crops;
    return photo;
  });
}

/** Makes one rated card per crop. Photos of an unknown taxon make no cards. */
export function toCards(curations: readonly Curation[], taxa: readonly Taxon[]): Card[] {
  return curations.flatMap((curation) => {
    const taxon = taxa.find(({ id }) => id === curation.taxon);
    if (!taxon) return [];
    return curation.photos.flatMap((photo) =>
      photo.crops.map(({ id, crop }) => ({
        id: `${photo.id}-${id}`,
        photo: photo.id,
        crop,
        ratings: rateCard(photo.tags, crop, taxon),
      })),
    );
  });
}
