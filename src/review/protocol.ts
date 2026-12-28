import { z } from 'zod';
import { cropSchema, idSchema, photoSchema } from '../content/schema';
import { traits } from '../content/traits';

/*
 * Photos whose bird is not certain yet (D-106). Players name them without being told what is right,
 * and the monthly run counts their answers.
 */

/** What players say about the bird besides its species. Forms need people who know them (D-077). */
export const reviewTraits = traits.filter((trait) => trait !== 'form');
export type ReviewTrait = (typeof reviewTraits)[number];

const shortIdSchema = idSchema.max(100);

/** What a player says about one photo. Null means that they cannot tell. */
export const reviewSchema = z.strictObject({
  photo: shortIdSchema,
  species: shortIdSchema.nullable(),
  sex: z.enum(['drake', 'hen']).nullable().optional(),
  age: z.enum(['adult', 'young']).nullable().optional(),
  eclipse: z.enum(['yes', 'no']).nullable().optional(),
});
export type Review = z.infer<typeof reviewSchema>;

/** The photos that a player has already answered. */
export const reviewedSchema = z.object({ photos: z.array(idSchema) });
export type Reviewed = z.infer<typeof reviewedSchema>;

const uncertainPhotoSchema = photoSchema
  .pick({ id: true, sourceUrl: true, imageUrl: true, attribution: true, license: true })
  .extend({
    crop: cropSchema.nullable(),
    /** The birds to choose from. Nothing says which one is on the label. */
    choices: z.array(idSchema).min(2),
    /** What else to ask, because the photo's tags do not say it. */
    traits: z.array(z.enum(reviewTraits)),
  });
export type UncertainPhoto = z.infer<typeof uncertainPhotoSchema>;

/** Where the site has the list of uncertain photos. */
export const reviewFile = 'review/photos.json';

/** The list on the site. All players get the same order, so that answers add up. */
export const uncertainPhotosSchema = z.array(uncertainPhotoSchema);
