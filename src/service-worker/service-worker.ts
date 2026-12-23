import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching';
import type { PrecacheEntry } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { photoCacheName } from '../offline/photo-cache';

/*
 * Runs in the background and answers the app's requests, so that DuckDeck works without a
 * connection (D-060).
 */

declare const self: ServiceWorkerGlobalScope & {
  /** The app's own files. The build fills in the list. */
  __WB_MANIFEST: (PrecacheEntry | string)[];
};

// The app and its pack manifests are saved together, so that they always fit each other.
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));

/** Photos that the player downloaded come from the device, and others from their own site. */
async function answerPhoto(request: Request): Promise<Response> {
  const cache = await caches.open(photoCacheName);
  const saved = await cache.match(request.url, { ignoreVary: true });
  return saved ?? fetch(request);
}

registerRoute(
  ({ request, sameOrigin }) => request.destination === 'image' && !sameOrigin,
  ({ request }) => answerPhoto(request),
);

// The first visit can use downloaded photos at once, without a reload.
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// A new version waits until the player accepts it, so that it never interrupts a round (D-061).
self.addEventListener('message', (event) => {
  const message = event.data as { type?: unknown } | null;
  if (message?.type === 'SKIP_WAITING') void self.skipWaiting();
});
