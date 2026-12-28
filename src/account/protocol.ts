import { z } from 'zod';
import { recordsSchema } from './records';

/*
 * What the app and the results service say to each other (DESIGN.md §5.3). Both use these schemas,
 * so neither trusts what the other sends.
 */

/**
 * Raise this whenever the privacy note about accounts changes in a way that players should agree
 * to again. Until they have, the service takes no more of their answers (D-063).
 */
export const privacyVersion = 4;

/** Why the service refused a request. */
export const problems = [
  /** The request makes no sense, or its records are damaged. */
  'invalid',
  /** The passkey, the recovery code, or the session is not known. */
  'unknown',
  /** The player has not agreed to the current privacy note. */
  'agreement',
  /** Too many requests in a short time, or the day's free allowance is used up. */
  'busy',
  /** The account holds as much as it can. */
  'full',
  /** Another player has the name. */
  'taken',
  'missing',
  'failed',
] as const;
export type Problem = (typeof problems)[number];
export const problemSchema = z.object({ problem: z.enum(problems) });

const idList = z.array(z.string().max(100)).max(2000);

/** What an account keeps besides the records. */
export const profileSchema = z.strictObject({
  startingLevel: z.enum(['beginner', 'average', 'expert']).nullable(),
  awards: z.strictObject({ mastered: idList, badges: idList, lookAlikeGroups: idList }),
});
export type Profile = z.infer<typeof profileSchema>;

export const accountSchema = z.object({
  /** A few characters of the account's random ID, for telling accounts apart. */
  number: z.string(),
  /** The privacy note that the player agreed to. */
  agreed: z.int(),
  profile: profileSchema,
});
export type Account = z.infer<typeof accountSchema>;

/** The player has signed in. The session is a secret that the app sends with every request. */
export const sessionSchema = z.object({ session: z.string(), account: accountSchema });
export type Session = z.infer<typeof sessionSchema>;

export const newAccountSchema = sessionSchema.extend({ recoveryCode: z.string() });
export type NewAccount = z.infer<typeof newAccountSchema>;

export const recoveryCodeSchema = z.object({ recoveryCode: z.string() });

/** Options and answers for passkeys. The browser and the service check what is in them. */
export const passkeyDataSchema = z.record(z.string(), z.unknown());

export const agreementSchema = z.strictObject({ agreed: z.literal(privacyVersion) });

/** Records from the account, after the ones that the device already has. */
export const pageSchema = z.object({
  /** As the devices sent them. */
  batches: z.array(recordsSchema),
  /** Where the next page starts. */
  cursor: z.int().nonnegative(),
  /** Whether that was everything. */
  done: z.boolean(),
});
export type RecordPage = z.infer<typeof pageSchema>;

/** The records are saved. A device that has everything up to here does not need to ask for them. */
export const savedSchema = z.object({ cursor: z.int().nonnegative() });
