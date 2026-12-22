import type { Card, CuratedPhoto, Curation, Photo } from './schema';

export function toPhotos({ taxon, photos }: Curation): Photo[] {
  return photos.map((curated) => {
    const photo: Photo & Partial<Pick<CuratedPhoto, 'crops'>> = { ...curated, taxon };
    delete photo.crops;
    return photo;
  });
}

/** Makes one card per crop. Cards are unrated until ratings exist (D-006). */
export function toCards({ photos }: Curation): Card[] {
  return photos.flatMap((photo) =>
    photo.crops.map(({ id, crop }) => ({
      id: `${photo.id}-${id}`,
      photo: photo.id,
      crop,
      rating: null,
    })),
  );
}
