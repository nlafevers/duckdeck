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

  return { attempts, addAttempt };
}
