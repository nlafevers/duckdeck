import { z } from 'zod';
import { loadValue, saveValue } from '../storage/saved-value';

const storageKey = 'duckdeck.account';

const savedAccountSchema = z.object({
  /** The secret that keeps this device signed in. */
  session: z.string(),
  /** The first characters of the account's random ID. */
  number: z.string(),
  /** Up to where this device has the records of the account. */
  cursor: z.int().nonnegative(),
});
export type SavedAccount = z.infer<typeof savedAccountSchema>;

/** The account that this device is signed in to, or null. */
export function loadAccount(): SavedAccount | null {
  return loadValue(storageKey, savedAccountSchema);
}

/** Saves the account on this device, or forgets it. Returns false when that is not possible. */
export function saveAccount(account: SavedAccount | null): boolean {
  if (account) return saveValue(storageKey, account);
  try {
    localStorage.removeItem(storageKey);
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
}
