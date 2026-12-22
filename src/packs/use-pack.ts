import { useCallback, useEffect, useState } from 'react';
import type { PackManifest } from '../content/schema';
import { loadPack } from './load-pack';

export type PackState =
  { status: 'loading' } | { status: 'ready'; manifest: PackManifest } | { status: 'failed' };

/** Loads a pack when the component appears. `retry` starts over after a failure. */
export function usePack(packId: string): { pack: PackState; retry: () => void } {
  const [pack, setPack] = useState<PackState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    loadPack(packId).then(
      (manifest) => {
        if (current) setPack({ status: 'ready', manifest });
      },
      (error: unknown) => {
        console.error(error);
        if (current) setPack({ status: 'failed' });
      },
    );
    return () => {
      current = false;
    };
  }, [packId, attempt]);

  const retry = useCallback(() => {
    setPack({ status: 'loading' });
    setAttempt((count) => count + 1);
  }, []);

  return { pack, retry };
}
