import { makeCuratedPhoto, makeTaxon } from '../content/fixtures';
import type { PhotoTags, Taxon } from '../content/schema';
import type { Asked, EngineCard, SpeciesWay } from './difficulty';

/** Test data for the engine. */

export const day = 24 * 60 * 60 * 1000;

interface CardOptions {
  taxon?: Taxon;
  tags?: Partial<PhotoTags>;
  crop?: EngineCard['crop'];
}

/** By default, a drake Mallard that is easy to see and to recognize. */
export function makeEngineCard(id: string, options: CardOptions = {}): EngineCard {
  const { taxon = makeTaxon('mallard'), tags = {}, crop = null } = options;
  return { id, photo: id, taxon, tags: { ...makeCuratedPhoto(1).tags, ...tags }, crop };
}

export function askSpecies(way: SpeciesWay = 'same-group'): Asked {
  return { subject: 'species', way, timed: false };
}
