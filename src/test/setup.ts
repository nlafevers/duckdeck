import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// jsdom does not have this. Nothing matches, as in a browser window of a computer.
vi.stubGlobal('matchMedia', () => ({ matches: false }));

afterEach(() => {
  cleanup();
});
