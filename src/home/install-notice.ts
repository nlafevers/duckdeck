import { z } from 'zod';
import { loadValue, saveValue } from '../storage/saved-value';

const storageKey = 'duckdeck.install-notice';

/** Whether the player closed the notice about installing DuckDeck. */
export function isInstallNoticeClosed(): boolean {
  return loadValue(storageKey, z.literal('closed')) !== null;
}

export function closeInstallNotice(): void {
  saveValue(storageKey, 'closed');
}
