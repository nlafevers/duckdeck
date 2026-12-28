import { z } from 'zod';

/*
 * Photos that players share (D-105). A player uploads a photo to iNaturalist under an open license,
 * and tells DuckDeck only the number of the observation.
 */

/** The number in the address of an observation on iNaturalist. */
export const observationSchema = z.int().positive();

export const shareSchema = z.strictObject({ observation: observationSchema });

/** Why a photo cannot be used, at least not yet. */
export const refusals = [
  /** There is no such observation. */
  'missing',
  /** iNaturalist rates it as casual, for example because the bird is marked as captive. */
  'casual',
  /** It is not a bird that DuckDeck has, or nobody has named the species yet. */
  'other-bird',
  /** None of its photos has a license that DuckDeck accepts. */
  'license',
  /** iNaturalist does not answer. */
  'unreachable',
] as const;
export type Refusal = (typeof refusals)[number];

/** What the service found out about an observation. */
export const verdictSchema = z.discriminatedUnion('result', [
  z.object({
    result: z.literal('shared'),
    /** DuckDeck's ID of the species. */
    taxon: z.string(),
    /** How many of the photos have an accepted license. */
    photos: z.int().positive(),
    /** How many people besides the photographer named the species. */
    agreeing: z.int().nonnegative(),
  }),
  z.object({ result: z.enum(refusals) }),
]);
export type Verdict = z.infer<typeof verdictSchema>;

/** `content/shared-photos.json`: what players shared, until somebody has looked at it. */
export const sharedPhotosSchema = z.strictObject({
  /** The last entry in the service's database that this list has taken over. */
  after: z.int().nonnegative(),
  photos: z.array(z.strictObject({ observation: observationSchema, taxon: z.string() })),
});
export type SharedPhotos = z.infer<typeof sharedPhotosSchema>;
