import { useCallback, useEffect, useState } from 'react';
import type { SavedHunt } from '../game/hunt-log';
import { listHunts, recordHunt } from './hunt-log';

/**
 * The player's hunts, oldest first, or null while they are being read. When they cannot be read or
 * saved, the app goes on with the hunts since it opened.
 */
export function useHunts(): {
  hunts: readonly SavedHunt[] | null;
  /** Adds or updates a hunt at once, and rejects when it could not be saved on the device. */
  saveHunt: (hunt: SavedHunt) => Promise<void>;
} {
  const [hunts, setHunts] = useState<readonly SavedHunt[] | null>(null);

  useEffect(() => {
    let current = true;
    listHunts()
      .catch((error: unknown) => {
        console.error(error);
        return [];
      })
      .then((saved) => {
        if (current) setHunts(saved);
      })
      .catch(console.error);
    return () => {
      current = false;
    };
  }, []);

  const saveHunt = useCallback((hunt: SavedHunt) => {
    setHunts((earlier) => [...(earlier ?? []).filter(({ id }) => id !== hunt.id), hunt]);
    return recordHunt(hunt);
  }, []);

  return { hunts, saveHunt };
}
