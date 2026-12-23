import { registerSW } from 'virtual:pwa-register';
import { createSignal, useSignal } from './signal';

/** Moves to the new version once there is one, which reloads the page. */
const pendingUpdate = createSignal<(() => void) | null>(null);

/** Starts the service worker, which keeps the app on the device and looks for new versions. */
export function registerServiceWorker(): void {
  const applyUpdate = registerSW({
    onNeedRefresh() {
      pendingUpdate.set(() => {
        applyUpdate().catch(console.error);
      });
    },
    onRegisteredSW(_url, registration) {
      // An installed app can stay open for weeks, so look again when the player comes back to it.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible' || !navigator.onLine) return;
        registration?.update().catch(console.error);
      });
    },
    onRegisterError: console.error,
  });
}

/** Moves to a new version that is ready on this device, or null when there is none. */
export function useUpdate(): (() => void) | null {
  return useSignal(pendingUpdate);
}
