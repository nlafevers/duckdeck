import { useCallback, useEffect, useState } from 'react';
import type { PackManifest } from '../content/schema';
import { loadPack } from './load-pack';
import { sitePackIds } from './site-packs';

export type PacksState =
  { status: 'loading' } | { status: 'ready'; manifests: PackManifest[] } | { status: 'failed' };

/** Loads the site's packs when the component appears. `retry` starts over after a failure. */
export function usePacks(): { packs: PacksState; retry: () => void } {
  const [packs, setPacks] = useState<PacksState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    Promise.all(sitePackIds.map(loadPack)).then(
      (manifests) => {
        if (current) setPacks({ status: 'ready', manifests });
      },
      (error: unknown) => {
        console.error(error);
        if (current) setPacks({ status: 'failed' });
      },
    );
    return () => {
      current = false;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setPacks({ status: 'loading' });
    setAttempt((count) => count + 1);
  }, []);

  return { packs, retry };
}
