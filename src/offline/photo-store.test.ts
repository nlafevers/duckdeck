import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makePlayableManifest } from '../content/fixtures';
import { FakeCache } from './fake-cache';
import {
  canStorePhotos,
  listStoredPhotos,
  removePhotos,
  requestPersistence,
  storePhotos,
} from './photo-store';

const { photos } = makePlayableManifest();
const urls = photos.map(({ imageUrl }) => imageUrl);
const signal = new AbortController().signal;
let cache: FakeCache;

function stubNavigator(properties: object) {
  vi.stubGlobal('navigator', { serviceWorker: {}, ...properties });
}

beforeEach(() => {
  cache = new FakeCache();
  stubNavigator({});
  vi.stubGlobal('caches', { open: () => Promise.resolve(cache) });
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response('photo'))),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('photos on the device', () => {
  it('are downloaded once each, and can be removed', async () => {
    const onStored = vi.fn();
    await storePhotos(photos, { signal, onStored });
    expect(onStored).toHaveBeenCalledTimes(photos.length);
    expect(fetch).toHaveBeenCalledTimes(photos.length);
    expect(await listStoredPhotos()).toEqual(new Set(urls));

    await removePhotos(urls.slice(1));
    expect(await listStoredPhotos()).toEqual(new Set(urls.slice(0, 1)));
  });

  it('are downloaded afresh, because copies from a round cannot be saved', async () => {
    // The browser refuses its own copy of a photo that a page only showed.
    vi.mocked(fetch).mockImplementation((_url, options) =>
      options?.cache === 'no-store'
        ? Promise.resolve(new Response('photo'))
        : Promise.reject(new TypeError('Failed to fetch')),
    );
    await storePhotos(photos, { signal, onStored: vi.fn() });
    expect(await listStoredPhotos()).toEqual(new Set(urls));
  });

  it('stop at the first one that fails, and keep the others', async () => {
    vi.mocked(fetch).mockImplementation((url) =>
      Promise.resolve(url === urls[8] ? new Response('', { status: 404 }) : new Response('photo')),
    );
    const storing = storePhotos(photos, { signal, onStored: vi.fn() });
    await expect(storing).rejects.toThrow('HTTP 404');
    const stored = await listStoredPhotos();
    expect(stored).toContain(urls[0]);
    expect(stored).not.toContain(urls[8]);
  });

  it('stop when the player asks', async () => {
    const stopping = new AbortController();
    vi.mocked(fetch).mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Stopped', 'AbortError'));
          });
        }),
    );
    const storing = storePhotos(photos, { signal: stopping.signal, onStored: vi.fn() });
    await vi.waitFor(() => {
      expect(fetch).toHaveBeenCalled();
    });
    stopping.abort();
    await expect(storing).rejects.toThrow('Stopped');
    expect(await listStoredPhotos()).toEqual(new Set());
  });

  it('are none in a browser that cannot keep them', async () => {
    vi.stubGlobal('navigator', {});
    expect(canStorePhotos()).toBe(false);
    expect(await listStoredPhotos()).toEqual(new Set());
  });
});

describe('persistent storage', () => {
  it('is requested unless the browser agreed before', async () => {
    const persist = vi.fn(() => Promise.resolve(true));
    stubNavigator({ storage: { persisted: () => Promise.resolve(false), persist } });
    await requestPersistence();
    expect(persist).toHaveBeenCalledOnce();

    stubNavigator({ storage: { persisted: () => Promise.resolve(true), persist } });
    await requestPersistence();
    expect(persist).toHaveBeenCalledOnce();
  });

  it('is skipped in older browsers', async () => {
    await expect(requestPersistence()).resolves.toBeUndefined();
  });
});
