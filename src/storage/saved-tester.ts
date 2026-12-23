import { z } from 'zod';
import { readTesterCode } from '../game/tester-code';
import { loadValue, saveValue } from './saved-value';

const storageKey = 'duckdeck.tester';

/** The tester code entered on this device, or null when there is none. */
export function loadTesterCode(): string | null {
  const saved = loadValue(storageKey, z.string());
  return saved === null ? null : readTesterCode(saved);
}

/** Saves the code on this device. Returns false when the browser does not allow it. */
export function saveTesterCode(code: string): boolean {
  return saveValue(storageKey, code);
}
