import groups from '../../content/look-alike-groups.json';
import type { LookAlikeGroup, Taxon } from '../content/schema';

const files = import.meta.glob<Taxon[]>('../../content/taxa/*.json', {
  eager: true,
  import: 'default',
});

/**
 * Every bird in DuckDeck, also those that no installed pack has photos of. Typed names are judged
 * against all of them, so that a name never gives away which birds a round can ask about (D-044).
 * `npm run content:validate` checks the files.
 */
export const collection: readonly Taxon[] = Object.values(files).flat();

/** The groups of similar birds that players can choose in ID Challenge Mode. */
export const lookAlikeGroups: readonly LookAlikeGroup[] = groups;
