import { useCallback, useRef, useState } from 'react';
import { loadAccount, saveAccount, type SavedAccount } from '../storage/saved-account';
import { clearRecords, forgetSynced } from '../storage/synced-records';
import type { Profile, Session } from './protocol';
import * as service from './service';
import { sync, type SyncResult } from './sync';

export type SyncState = 'waiting' | 'syncing' | 'done' | service.AccountTrouble;

interface AccountOptions {
  /** The random ID of this device. */
  player: string;
  /** Called after each sync, before the player can start the next round. */
  onSynced: (result: SyncResult) => Promise<void>;
  /** Called after the player had their progress deleted from this device. */
  onCleared: () => void;
}

/** Only one tab at a time, so that two do not send the same answers. */
async function whenFree(task: () => Promise<void>): Promise<void> {
  // Some browsers, and tests, do not have locks.
  const { locks } = navigator as Partial<Navigator>;
  if (!locks) return task();
  await locks.request('duckdeck-sync', task);
}

/** The player's account, if they have one, and everything they can do with it. */
export function useAccount({ player, onSynced, onCleared }: AccountOptions) {
  const [account, setAccount] = useState(loadAccount);
  const [state, setState] = useState<SyncState>('waiting');
  /** The latest account, for work that goes on while the player does something else. */
  const latest = useRef(account);
  /** Syncs wait for each other. */
  const last = useRef(Promise.resolve());

  const change = useCallback((updated: SavedAccount | null) => {
    latest.current = updated;
    setAccount(updated);
    saveAccount(updated);
  }, []);

  const syncOnce = useCallback(
    async (profile: Profile) => {
      const started = latest.current;
      if (!started) return;
      const isCurrent = () => latest.current?.session === started.session;
      setState('syncing');
      try {
        const result = await sync(started, {
          player,
          profile,
          isCurrent,
          saveCursor: (cursor) => {
            if (isCurrent()) change({ ...started, cursor });
          },
        });
        if (!isCurrent()) return;
        await onSynced(result);
        setState('done');
      } catch (error) {
        if (!isCurrent()) return;
        const trouble = service.troubleOf(error);
        // The account was deleted, or nobody used this device for a year.
        if (trouble === 'unknown') change(null);
        setState(trouble);
      }
    },
    [change, onSynced, player],
  );

  const syncNow = useCallback(
    (profile: Profile): Promise<void> => {
      last.current = last.current.then(() => whenFree(() => syncOnce(profile)));
      return last.current;
    },
    [syncOnce],
  );

  /** Every account starts without a list of what it has, because the last one may be another. */
  async function open({ session, account: opened }: Session): Promise<void> {
    await forgetSynced();
    setState('waiting');
    change({ session, number: opened.number, cursor: 0 });
  }

  return {
    account,
    state,
    syncNow,
    /** Returns the recovery code, which the player sees only once. */
    create: async (profile: Profile): Promise<string> => {
      const created = await service.createAccount(profile);
      await open(created);
      return created.recoveryCode;
    },
    signIn: async () => open(await service.signIn()),
    signInWithCode: async (code: string) => open(await service.signInWithCode(code)),
    addPasskey: async () => {
      if (latest.current) await service.addPasskey(latest.current.session);
    },
    renewCode: async () =>
      latest.current ? service.renewRecoveryCode(latest.current.session) : null,
    agree: async () => {
      if (!latest.current) return;
      await service.agree(latest.current.session);
      setState('waiting');
    },
    /** Works without a connection too. The service then forgets the session after a year. */
    signOut: async (clear: boolean) => {
      const session = latest.current?.session;
      change(null);
      if (session !== undefined) await service.endSession(session).catch(service.troubleOf);
      if (!clear) return;
      await clearRecords();
      onCleared();
    },
    /** What is on this device stays. */
    remove: async () => {
      if (latest.current) await service.deleteAccount(latest.current.session);
      change(null);
    },
  };
}

export type AccountControl = ReturnType<typeof useAccount>;
