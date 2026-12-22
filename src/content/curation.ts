import type { Card, CuratedPhoto, Curation, Photo } from './schema';

export function toPhotos({ taxon, photos }: Curation): Photo[] {
  return photos.map((curated) => {
    const photo: Photo & Partial<Pick<CuratedPhoto, 'crops'>> = { ...curated, taxon };
    delete photo.crops;
    return photo;
  });
}

/** Makes one card per crop. */
export function toCards(curations: readonly Curation[]): Card[] {
  return curations.flatMap(({ photos }) =>
    photos.flatMap((photo) =>
      photo.crops.map(({ id, crop }) => ({ id: `${photo.id}-${id}`, photo: photo.id, crop })),
    ),
  );
}
