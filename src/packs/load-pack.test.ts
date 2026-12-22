import { afterEach, describe, expect, it, vi } from 'vitest';
import { makePlayableManifest } from '../content/fixtures';
import { loadPack } from './load-pack';

function respondWith(response: Response) {
  const fetchMock = vi.fn(() => Promise.resolve(response));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('loadPack', () => {
  it('downloads the manifest from the site', async () => {
    const manifest = makePlayableManifest();
    const fetchMock = respondWith(Response.json(manifest));
    expect(await loadPack('test-pack')).toEqual(manifest);
    expect(fetchMock).toHaveBeenCalledWith(`${import.meta.env.BASE_URL}packs/test-pack.json`);
  });

  it('refuses a manifest with a license DuckDeck does not accept', async () => {
    const manifest = makePlayableManifest();
    const photos = manifest.photos.map((photo) => ({ ...photo, license: 'CC-BY-NC-4.0' }));
    respondWith(Response.json({ ...manifest, photos }));
    await expect(loadPack('test-pack')).rejects.toThrow('license');
  });

  it('fails when the pack is missing', async () => {
    respondWith(new Response('Not found', { status: 404 }));
    await expect(loadPack('test-pack')).rejects.toThrow('HTTP 404');
  });
});
