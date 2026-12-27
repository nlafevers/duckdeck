import type { SavedAccount } from '../storage/saved-account';
import { addFromAccount, listUnsynced, markSynced } from '../storage/synced-records';
import type { Profile } from './protocol';
import { countRecords, toDevice, toShared } from './records';
import * as service from './service';

/*
 * Brings a device and the player's account to the same state (D-097). Records never change, except
 * for hunts that go on, so there is nothing to decide between: each side gets what it lacks.
 */

export interface SyncResult {
  /** What all of the player's devices know together. */
  profile: Profile;
  /** How many records came from other devices. */
  received: number;
}

interface SyncOptions {
  /** The random ID of this device. */
  player: string;
  profile: Profile;
  /** Whether the player is still signed in to the account. */
  isCurrent: () => boolean;
  /** Remembers how far the device got, so that a sync that breaks off goes on there. */
  saveCursor: (cursor: number) => void;
}
export async function sync(
  { session, cursor: start }: SavedAccount,
  { player, profile, isCurrent, saveCursor }: SyncOptions,
): Promise<SyncResult> {
  /** A player who signs out may want nothing of theirs to stay on the device. */
  function stopWhenSignedOut() {
    if (!isCurrent()) throw new service.AccountError('canceled');
  }

  const merged = await service.mergeProfile(session, profile);

  // First what the account has. Otherwise a device that signs in again would send it all twice.
  let cursor = start;
  let received = 0;
  let done = false;
  while (!done) {
    const page = await service.loadRecords(session, cursor);
    for (const batch of page.batches) {
      stopWhenSignedOut();
      received += await addFromAccount(toDevice(batch, player));
    }
    cursor = page.cursor;
    done = page.done;
    saveCursor(cursor);
  }

  let waiting = await listUnsynced();
  while (countRecords(waiting) > 0) {
    stopWhenSignedOut();
    cursor = await service.saveRecords(session, cursor, toShared(waiting));
    stopWhenSignedOut();
    await markSynced(waiting);
    saveCursor(cursor);
    waiting = await listUnsynced();
  }
  return { profile: merged, received };
}
