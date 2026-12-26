import flyways from '../../content/region-sets/north-american-flyways.json';
import federal from '../../content/regulations/federal.json';
import type { FederalRegulations, Region, StateRegulations } from '../content/schema';

const files = import.meta.glob<StateRegulations>('../../content/regulations/states/*.json', {
  eager: true,
  import: 'default',
});

/** The states with stored bag limits. `npm run content:validate` checks the files. */
export const stateRegulations: readonly StateRegulations[] = Object.values(files);

/** Birds that may not be hunted in any state. */
export const federalRegulations = federal as FederalRegulations;

/** The flyways, and the states, provinces, and territories in them. */
export const regions = flyways.regions as readonly Region[];

/** Every state in the flyways, by name. */
export const states: readonly { id: string; name: string }[] = regions
  .filter(({ kind }) => kind === 'state')
  .map(({ id, name }) => ({ id, name }))
  .sort((a, b) => a.name.localeCompare(b.name));
