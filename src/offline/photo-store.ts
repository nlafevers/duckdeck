import type { Photo } from '../content/schema';
import { photoCacheName } from './photo-cache';

/** Whether this browser can keep photos for playing without a connection. */
export function canStorePhotos(): boolean {
  return 'caches' in globalThis && 'serviceWorker' in navigator;
}

/** The image URLs of the photos on this device. */
export async function listStoredPhotos(): Promise<Set<string>> {
  if (!canStorePhotos()) return new Set();
  const cache = await caches.open(photoCacheName);
  return new Set((await cache.keys()).map(({ url }) => url));
}

/** Browsers load about this many files from one site at a time. */
const parallelDownloads = 6;

interface StoreOptions {
  signal: AbortSignal;
  /** Called for every photo, once it is on the device. */
  onStored: (imageUrl: string) => void;
}

/** Downloads photos to this device. Rejects at the first one that fails, and keeps the others. */
export async function storePhotos(
  photos: readonly Photo[],
  { signal, onStored }: StoreOptions,
): Promise<void> {
  const cache = await caches.open(photoCacheName);
  const stopping = new AbortController();
  const stop = () => {
    stopping.abort();
  };
  signal.addEventListener('abort', stop);
  const queue = [...photos];

  async function storeNext(): Promise<void> {
    for (let photo = queue.shift(); photo; photo = queue.shift()) {
      const { imageUrl } = photo;
      // Always a fresh copy. The photos' site leaves out the header that lets the app read a photo
      // when a page only shows it, so the browser's copy of a photo from a round cannot be saved.
      const response = await fetch(imageUrl, { cache: 'no-store', signal: stopping.signal });
      if (!response.ok) {
        throw new Error(`${imageUrl} could not be downloaded (HTTP ${String(response.status)})`);
      }
      await cache.put(imageUrl, response);
      onStored(imageUrl);
    }
  }

  try {
    await Promise.all(Array.from({ length: parallelDownloads }, storeNext));
  } catch (error) {
    stop();
    throw error;
  } finally {
    signal.removeEventListener('abort', stop);
  }
}

export async function removePhotos(imageUrls: readonly string[]): Promise<void> {
  if (imageUrls.length === 0) return;
  const cache = await caches.open(photoCacheName);
  await Promise.all(imageUrls.map((url) => cache.delete(url, { ignoreVary: true })));
}

/**
 * Asks the browser not to clear DuckDeck's data when the device runs low on space. Most browsers
 * decide by themselves, and more often agree when the app is installed.
 */
export async function requestPersistence(): Promise<void> {
  // Older browsers do not have this.
  const storage = (navigator as { storage?: Partial<StorageManager> }).storage;
  if (!(await storage?.persisted?.())) await storage?.persist?.();
}
