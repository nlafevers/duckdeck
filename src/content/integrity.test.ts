import { describe, expect, it } from 'vitest';
import { makeForm, makeForms, makeLibrary } from './fixtures';
import { findIntegrityProblems, type ContentLibrary } from './integrity';

/** Applies one deliberate mistake to a valid library and returns the problems found. */
function problemsAfter(breakIt: (library: ContentLibrary) => void): string[] {
  const library = makeLibrary();
  breakIt(library);
  return findIntegrityProblems(library);
}

function at<T>(items: T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new Error(`No fixture item at ${String(index)}`);
  return item;
}

describe('findIntegrityProblems', () => {
  it('finds nothing wrong with a valid library', () => {
    expect(findIntegrityProblems(makeLibrary())).toEqual([]);
  });

  it('reports another name that is listed twice or belongs to another species', () => {
    const problems = problemsAfter(({ taxa }) => {
      at(taxa, 0).otherNames.push('Greenhead', 'Greenhead', 'mottled-duck');
    });
    expect(problems).toEqual([
      'Taxon mallard: other name Greenhead is listed twice',
      'Taxon mallard: other name mottled-duck is the common name of a species',
    ]);
  });

  it('reports a look-alike that does not exist', () => {
    const problems = problemsAfter((library) => {
      at(library.taxa, 0).lookAlikes.push('phantom-duck');
    });
    expect(problems).toEqual(['Taxon mallard: look-alike phantom-duck does not exist']);
  });

  it('reports a learned look-alike that does not exist', () => {
    const problems = problemsAfter((library) => {
      library.lookAlikeChanges = { added: [['mallard', 'phantom-duck']], removed: [] };
    });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('phantom-duck');
  });

  it('reports a look-alike pair listed on one side only', () => {
    const problems = problemsAfter((library) => {
      at(library.taxa, 1).lookAlikes = [];
    });
    expect(problems).toEqual(['Taxon mallard: look-alike mottled-duck does not list mallard back']);
  });

  it('reports a look-alike group with a bird that does not exist or is listed twice', () => {
    const problems = problemsAfter(({ lookAlikeGroups }) => {
      at(lookAlikeGroups, 0).taxa.push('mallard', 'phantom-duck');
    });
    expect(problems).toEqual([
      'Look-alike group mallards: taxon mallard is listed twice',
      'Look-alike group mallards: taxon phantom-duck does not exist',
    ]);
  });

  it('reports duplicate IDs', () => {
    const problems = problemsAfter((library) => {
      library.sources.push(at(library.sources, 0));
    });
    expect(problems).toEqual(['Duplicate source ID: survey']);
  });

  it('accepts forms of a species', () => {
    const problems = problemsAfter((library) => {
      Object.assign(at(library.taxa, 0), makeForms(makeForm('mallard-island')));
    });
    expect(problems).toEqual([]);
  });

  it('reports a form that shares its ID, its name, or its iNaturalist ID with another', () => {
    const problems = problemsAfter((library) => {
      const taxon = at(library.taxa, 0);
      Object.assign(
        taxon,
        makeForms(
          makeForm('mallard-island', { commonName: 'Island Mallard', inaturalistTaxonId: 5 }),
          makeForm('mallard-island', { commonName: 'Island Mallard', inaturalistTaxonId: 5 }),
        ),
      );
    });
    expect(problems.join('\n')).toContain('mallard-island');
    expect(problems.join('\n')).toContain('Island Mallard');
    expect(problems.join('\n')).toContain('5');
  });

  it('reports a source of a form that does not exist', () => {
    const problems = problemsAfter((library) => {
      Object.assign(
        at(library.taxa, 0),
        makeForms(makeForm('mallard-island', { sources: ['phantom-book'] })),
      );
    });
    expect(problems.join('\n')).toContain('phantom-book');
  });

  it('reports a pack taxon that occurs in no flyway', () => {
    const problems = problemsAfter((library) => {
      library.taxonRegions.pop();
    });
    expect(problems).toEqual(['Pack ducks: taxon mottled-duck does not occur in any flyway']);
  });

  it('reports a pack taxon that does not exist', () => {
    const problems = problemsAfter((library) => {
      at(library.packs, 0).taxa.push('phantom-duck');
    });
    expect(problems).toEqual(['Pack ducks: taxon phantom-duck does not exist']);
  });

  it('reports a state outside every flyway', () => {
    const problems = problemsAfter((library) => {
      at(at(library.regionSets, 0).regions, 2).parents = [];
    });
    expect(problems).toEqual(['Region us-xx: a state needs at least one parent region']);
  });

  it('reports abundance records with unknown regions or sources', () => {
    const problems = problemsAfter((library) => {
      library.taxonRegions.push({
        taxon: 'mallard',
        region: 'north',
        abundance: 'common',
        sources: ['hearsay'],
        note: 'Note.',
      });
    });
    expect(problems).toEqual([
      'Abundance record: region north does not exist',
      'Abundance of mallard in north: source hearsay does not exist',
    ]);
  });

  it('reports two abundance records for the same taxon and region', () => {
    const problems = problemsAfter((library) => {
      library.taxonRegions.push(at(library.taxonRegions, 0));
    });
    expect(problems).toEqual(['Duplicate abundance record: mallard in east']);
  });

  it('reports a number of drakes that does not fit the photo', () => {
    const card = at(at(at(makeLibrary().curations, 0).photos, 0).crops, 0);
    const problemsWith = (sex: 'male' | 'mixed', counts: { birds?: number; drakes?: number }) =>
      problemsAfter((library) => {
        const photo = at(at(library.curations, 0).photos, 0);
        photo.tags = { ...photo.tags, sex };
        photo.crops = [{ ...card, ...counts }];
      });
    expect(problemsWith('male', { birds: 2 })).toEqual([]);
    expect(problemsWith('mixed', {})).toEqual([]);
    expect(problemsWith('mixed', { birds: 3, drakes: 2 })).toEqual([]);
    for (const counts of [{ birds: 3 }, { birds: 3, drakes: 3 }]) {
      expect(problemsWith('mixed', counts)).toEqual([
        expect.stringMatching(/needs a number of drakes that leaves at least one hen$/),
      ]);
    }
    expect(problemsWith('male', { birds: 3, drakes: 2 })).toEqual([
      expect.stringMatching(/does not show both sexes$/),
    ]);
  });
});
