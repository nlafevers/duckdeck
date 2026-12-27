import { useCallback, useEffect, useState } from 'react';
import type { Attempt } from '../game/attempt';
import { listAttempts, recordAttempt } from './attempt-log';

/**
 * The player's answers, oldest first, or null while they are being read. When they cannot be read
 * or saved, the app goes on with the answers given since it opened.
 */
export function useAttempts(): {
  attempts: readonly Attempt[] | null;
  /** Adds an answer at once, and rejects when it could not be saved on the device. */
  addAttempt: (attempt: Attempt) => Promise<void>;
  /** Reads them again, after some came from another device. */
  reloadAttempts: () => Promise<void>;
  /** After they were deleted from the device. */
  forgetAttempts: () => void;
} {
  const [attempts, setAttempts] = useState<readonly Attempt[] | null>(null);

  useEffect(() => {
    let current = true;
    listAttempts()
      .catch((error: unknown) => {
        console.error(error);
        return [];
      })
      .then((saved) => {
        if (current) setAttempts(saved);
      })
      .catch(console.error);
    return () => {
      current = false;
    };
  }, []);

  const addAttempt = useCallback((attempt: Attempt) => {
    setAttempts((earlier) => [...(earlier ?? []), attempt]);
    return recordAttempt(attempt);
  }, []);

  const reloadAttempts = useCallback(async () => {
    const saved = await listAttempts();
    // An answer that is being saved right now is not among them yet.
    const ids = new Set(saved.map(({ id }) => id));
    setAttempts((earlier) => [...saved, ...(earlier ?? []).filter(({ id }) => !ids.has(id))]);
  }, []);
  const forgetAttempts = useCallback(() => {
    setAttempts([]);
  }, []);

  return { attempts, addAttempt, reloadAttempts, forgetAttempts };
}
