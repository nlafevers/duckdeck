import { z } from 'zod';
import { idSchema } from '../content/schema';
import { isPlayerName } from './names';

/*
 * The daily challenge (D-103, D-104): what the site prepares, what the results service keeps, and
 * what it tells the app. Points are whole tenths, so that sums stay exact.
 */

export const dailyLength = 10;
/** In milliseconds, for each bird. */
export const dailyAnswerMs = 20_000;
/** The packs whose birds can come up. */
export const dailyPacks: readonly string[] = ['ducks-and-coots', 'geese-and-brant'];
/** Stands for the daily challenge in the answer log, where a challenge names its set of birds. */
export const dailyBirdSet = 'daily';

export const dateSchema = z.iso.date();

/** What the app needs to ask about a bird. The right answer is in the app's own packs. */
export const dailyQuestionSchema = z.object({
  card: idSchema,
  way: z.enum(['unlike', 'same-group', 'look-alikes']),
  /** Species to choose from, in the order shown to everyone. */
  choices: z.array(idSchema).min(2),
});
export type DailyQuestion = z.infer<typeof dailyQuestionSchema>;

/** A question that the daily challenge can ask. The site build prepares them. */
export const poolQuestionSchema = dailyQuestionSchema.extend({
  photo: idSchema,
  /** The right species. */
  taxon: idSchema,
  /** The points for naming the bird, and for "I don't know". */
  right: z.int().positive(),
  unknown: z.int().nonnegative(),
});
export type PoolQuestion = z.infer<typeof poolQuestionSchema>;

/** The round of one day. */
export const dailyRoundSchema = z.object({
  date: dateSchema,
  /** The round's ID in the answer log. */
  id: z.uuid(),
  questions: z.array(dailyQuestionSchema).length(dailyLength),
});
export type DailyRound = z.infer<typeof dailyRoundSchema>;

/** What a player answered, in the order of the round. Null when they did not know. */
export const dailyAnswersSchema = z.strictObject({
  date: dateSchema,
  answers: z.array(idSchema.nullable()).length(dailyLength),
});
export type DailyAnswers = z.infer<typeof dailyAnswersSchema>;

const placeSchema = z.object({ place: z.int().positive(), points: z.int().nonnegative() });

const rankingSchema = z.object({
  /** How many players have a score. */
  players: z.int().nonnegative(),
  /** The best ones, best first. Equal scores share a place. */
  top: z.array(placeSchema.extend({ name: z.string() })),
  /** Where the player who asks is, if they have a score. */
  own: placeSchema.nullable(),
});
export type Ranking = z.infer<typeof rankingSchema>;

export const boardSchema = z.object({
  /** The made-up name of the player who asks, once they have joined. */
  name: z.string().nullable(),
  /** From Monday to Sunday. */
  week: rankingSchema,
  month: rankingSchema,
});
export type Board = z.infer<typeof boardSchema>;

export const nameSchema = z.strictObject({ name: z.string().refine(isPlayerName) });
/** Names that a player can choose from when they join. */
export const nameChoicesSchema = z.object({ names: z.array(z.string()).min(1) });
