import { useEffect, useRef, useState } from 'react';
import { findMissing, findUnneeded, type Download } from '../game/downloads';
import { loadChosenDownloads, saveChosenDownloads } from '../storage/saved-downloads';
import { listStoredPhotos, removePhotos, requestPersistence, storePhotos } from './photo-store';

export interface Downloads {
  /** The image URLs of the photos on this device, or null until they are known. */
  stored: ReadonlySet<string> | null;
  /** The IDs of the downloads that the player wants to keep. */
  chosen: readonly string[];
  /** The download that is going on. */
  running: { id: string; done: number; total: number } | null;
  /** Why the last download or removal stopped early. */
  problem: 'connection' | 'storage' | null;
  start: (download: Download) => void;
  cancel: () => void;
  remove: (download: Download) => void;
}

function describeProblem(error: unknown): Downloads['problem'] {
  if (error instanceof DOMException && error.name === 'AbortError') return null;
  const isFull = error instanceof DOMException && error.name === 'QuotaExceededError';
  return isFull ? 'storage' : 'connection';
}

async function readStored(): Promise<ReadonlySet<string>> {
  try {
    return await listStoredPhotos();
  } catch (error) {
    console.error(error);
    return new Set();
  }
}

/** The photos that the player keeps on this device. `available` is everything there is. */
export function useDownloads(available: readonly Download[]): Downloads {
  const [stored, setStored] = useState<ReadonlySet<string> | null>(null);
  const [chosen, setChosen] = useState(loadChosenDownloads);
  const [running, setRunning] = useState<Downloads['running']>(null);
  const [problem, setProblem] = useState<Downloads['problem']>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    readStored().then(setStored).catch(console.error);
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Photos that no download needs anymore, such as those from before a pack moved to another site,
  // would take up space until the next download.
  useEffect(() => {
    if (available.length === 0) return;
    listStoredPhotos()
      .then((urls) => removePhotos(findUnneeded(available, loadChosenDownloads(), urls)))
      .then(readStored)
      .then(setStored)
      .catch(console.error);
  }, [available]);

  function choose(updated: string[]) {
    setChosen(updated);
    saveChosenDownloads(updated);
  }

  /** Removes what no chosen download needs, such as photos that a new version of a pack dropped. */
  async function clean(kept: readonly string[]) {
    await removePhotos(findUnneeded(available, kept, await listStoredPhotos()));
  }

  async function run(download: Download, signal: AbortSignal) {
    const kept = [...new Set([...chosen, download.id])];
    choose(kept);
    setProblem(null);
    try {
      const missing = findMissing(download, await listStoredPhotos());
      setRunning({ id: download.id, done: 0, total: missing.length });
      await requestPersistence().catch(console.error);
      await storePhotos(missing, {
        signal,
        onStored: () => {
          setRunning((state) => state && { ...state, done: state.done + 1 });
        },
      });
      await clean(kept);
    } catch (error) {
      if (!signal.aborted) console.error(error);
      setProblem(describeProblem(error));
    }
    setStored(await readStored());
    setRunning(null);
    abortRef.current = null;
  }

  return {
    stored,
    chosen,
    running,
    problem,
    start: (download) => {
      if (abortRef.current) return;
      abortRef.current = new AbortController();
      void run(download, abortRef.current.signal);
    },
    cancel: () => {
      abortRef.current?.abort();
    },
    remove: (download) => {
      const kept = chosen.filter((id) => id !== download.id);
      choose(kept);
      setProblem(null);
      clean(kept)
        .catch((error: unknown) => {
          console.error(error);
          setProblem('storage');
        })
        .then(readStored)
        .then(setStored)
        .catch(console.error);
    },
  };
}
