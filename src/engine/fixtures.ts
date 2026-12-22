import { makeCuratedPhoto, makeTaxon } from '../content/fixtures';
import type { PhotoTags, Taxon } from '../content/schema';
import type { Answer } from './answer';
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

interface AnswerOptions {
  way?: SpeciesWay;
  /** The taxon ID that the player answered, or null for "I don't know". Right by default. */
  given?: string | null;
  mode?: Answer['mode'];
  answeredAt?: number;
}

/** An answer that names the bird on a card. By default, a right one from four choices. */
export function makeAnswer(card: EngineCard, options: AnswerOptions = {}): Answer {
  const { way = 'same-group', given = card.taxon.id, mode = 'learning', answeredAt = 0 } = options;
  const isTyped = way === 'typed' || way === 'typed-with-suggestions';
  const choices = isTyped ? [] : [card.taxon.id, 'teal', 'gadwall', 'wigeon'];
  const right = given === card.taxon.id;
  return {
    card: card.id,
    mode,
    answeredAt,
    parts: [{ asked: askSpecies(way), choices, given, right }],
  };
}
