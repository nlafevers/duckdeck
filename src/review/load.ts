import { reviewFile, uncertainPhotosSchema, type UncertainPhoto } from './protocol';

/** Downloads the list of uncertain photos from the site. */
export async function loadUncertainPhotos(): Promise<UncertainPhoto[]> {
  const response = await fetch(import.meta.env.BASE_URL + reviewFile);
  if (!response.ok) {
    throw new Error(`The uncertain photos could not be loaded (HTTP ${String(response.status)})`);
  }
  return uncertainPhotosSchema.parse(await response.json());
}
