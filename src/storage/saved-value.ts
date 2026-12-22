import type { z } from 'zod';

/** The value saved on this device, or null when there is none or it cannot be read. */
export function loadValue<T>(key: string, schema: z.ZodType<T>): T | null {
  try {
    const saved = localStorage.getItem(key);
    return saved === null ? null : schema.parse(JSON.parse(saved));
  } catch (error) {
    console.error(error);
    return null;
  }
}

/** Saves a value on this device. Returns false when the browser does not allow it. */
export function saveValue(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
}
