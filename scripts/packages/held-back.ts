/**
 * Packages that wait on purpose, with the reason. The monthly report repeats it, so that nobody has
 * to look into it again (DD-6.1). Remove an entry once its package can be updated.
 */
export const heldBack: Readonly<Partial<Record<string, string>>> = {
  '@playwright/test':
    'Pinned, because every version needs its own browser on each computer that runs the tests. Update it by hand, together with the browser.',
  typescript: 'typescript-eslint works only with versions below 6.1 (D-019).',
};
