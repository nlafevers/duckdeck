import type { Card, CuratedPhoto, Curation, Photo } from './schema';

/** Without the photos that are held back from the packs. */
export function listReleased(curations: readonly Curation[]): Curation[] {
  return curations.map((curation) => ({
    ...curation,
    photos: curation.photos.filter(({ heldBack }) => !heldBack),
  }));
}

export function toPhotos({ taxon, photos }: Curation): Photo[] {
  return photos.map((curated) => {
    const photo: Photo &
      Partial<
        Pick<
          CuratedPhoto,
          | 'crops'
          | 'heldBack'
          | 'doubt'
          | 'review'
          | 'agency'
          | 'validator'
          | 'identifications'
          | 'formIdentifications'
        >
      > = {
      ...curated,
      taxon,
    };
    delete photo.crops;
    delete photo.heldBack;
    delete photo.doubt;
    delete photo.review;
    delete photo.agency;
    delete photo.validator;
    delete photo.identifications;
    delete photo.formIdentifications;
    return photo;
  });
}

/** Makes one card per crop. */
export function toCards(curations: readonly Curation[]): Card[] {
  return curations.flatMap(({ photos }) =>
    photos.flatMap((photo) =>
      photo.crops.map((crop) => ({ ...crop, id: `${photo.id}-${crop.id}`, photo: photo.id })),
    ),
  );
}
