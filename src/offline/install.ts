import { createSignal, useSignal } from './signal';

/** Chrome, Edge, and Samsung Internet send this event when a site can be installed. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
}

/**
 * How the player can install DuckDeck: with the browser's own prompt, by hand on an iPhone or iPad,
 * or not (because it is installed, or the browser cannot).
 */
export type InstallWay = 'prompt' | 'by-hand' | 'none';

const promptEvent = createSignal<InstallPromptEvent | null>(null);
/** Whether the player installed DuckDeck while this page was open. */
const isDone = createSignal(false);

/** Listens from the start, because browsers send the event once, soon after the page loads. */
export function watchInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    // DuckDeck shows a notice of its own instead of the browser's.
    event.preventDefault();
    promptEvent.set(event as InstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => {
    promptEvent.set(null);
    isDone.set(true);
  });
}

/** Whether DuckDeck was opened from the home screen, in a window of its own. */
function isInstalled(): boolean {
  const isStandalone = 'standalone' in navigator && navigator.standalone === true;
  return isStandalone || window.matchMedia('(display-mode: standalone)').matches;
}

/** iPads call themselves Macs, but no Mac has a touch screen. */
function isAppleMobile(): boolean {
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)
  );
}

export function useInstallWay(): InstallWay {
  const canPrompt = useSignal(promptEvent) !== null;
  const isInstalledNow = useSignal(isDone);
  if (isInstalledNow || isInstalled()) return 'none';
  if (canPrompt) return 'prompt';
  return isAppleMobile() ? 'by-hand' : 'none';
}

/** Opens the browser's own question. A browser lets each event ask only once. */
export async function askToInstall(): Promise<void> {
  const event = promptEvent.get();
  promptEvent.set(null);
  await event?.prompt();
}
