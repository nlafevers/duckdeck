import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import type { ContentLibrary } from '../../src/content/integrity';
import {
  curationSchema,
  federalCeilingsSchema,
  federalRegulationsSchema,
  playerResultsSchema,
  lookAlikeGroupSchema,
  packSchema,
  photoSearchesSchema,
  regionSetSchema,
  sourceSchema,
  stateRegulationsSchema,
  taxonRegionSchema,
  taxonSchema,
} from '../../src/content/schema';

/** The repository's authored content. */
export const contentDir = path.resolve(import.meta.dirname, '../../content');

export interface LoadedContent {
  library: ContentLibrary;
  /** Unreadable files and records that do not match their schema; those records are left out. */
  problems: string[];
}

/** Reads and validates every content file in a directory laid out as in content/README.md. */
export async function loadContent(dir: string = contentDir): Promise<LoadedContent> {
  const problems: string[] = [];

  async function readRecords<T>(file: string, schema: z.ZodType<T>): Promise<T[]> {
    const label = path.relative(dir, file);
    let data: unknown;
    try {
      data = JSON.parse(await readFile(file, 'utf8'));
    } catch (error) {
      problems.push(`${label}: ${error instanceof Error ? error.message : String(error)}`);
      return [];
    }

    const result = schema.safeParse(data);
    if (result.success) return [result.data];
    for (const issue of result.error.issues) {
      const at = z.core.toDotPath(issue.path);
      problems.push(`${label}: ${at ? `${at}: ` : ''}${issue.message}`);
    }
    return [];
  }

  async function readFolder<T>(folder: string, schema: z.ZodType<T>): Promise<T[]> {
    const folderPath = path.join(dir, folder);
    let names: string[];
    try {
      names = await readdir(folderPath);
    } catch (error) {
      problems.push(`${folder}: ${error instanceof Error ? error.message : String(error)}`);
      return [];
    }
    const files = names.filter((name) => name.endsWith('.json')).sort();
    if (files.length === 0) problems.push(`${folder}: has no .json files`);
    const records = await Promise.all(
      files.map((name) => readRecords(path.join(folderPath, name), schema)),
    );
    return records.flat();
  }

  const [
    sources,
    taxa,
    lookAlikeGroups,
    packs,
    regionSets,
    taxonRegions,
    curations,
    results,
    federal,
    states,
    ceilings,
    photoSearches,
  ] = await Promise.all([
    readRecords(path.join(dir, 'sources.json'), z.array(sourceSchema)),
    readFolder('taxa', z.array(taxonSchema)),
    readRecords(path.join(dir, 'look-alike-groups.json'), z.array(lookAlikeGroupSchema)),
    readFolder('packs', packSchema),
    readFolder('region-sets', regionSetSchema),
    readFolder('taxon-regions', z.array(taxonRegionSchema)),
    readFolder('curation', curationSchema),
    readRecords(path.join(dir, 'results.json'), playerResultsSchema),
    readRecords(path.join(dir, 'regulations/federal.json'), federalRegulationsSchema),
    readFolder('regulations/states', stateRegulationsSchema),
    readFolder('regulations/flyways', federalCeilingsSchema),
    readRecords(path.join(dir, 'photo-searches.json'), photoSearchesSchema),
  ]);

  return {
    library: {
      sources: sources.flat(),
      taxa: taxa.flat(),
      lookAlikeGroups: lookAlikeGroups.flat(),
      packs,
      regionSets,
      taxonRegions: taxonRegions.flat(),
      curations,
      difficulty: results[0]?.difficulty ?? { bird: {}, view: {}, photo: {}, question: {} },
      lookAlikeChanges: results[0]?.lookAlikes ?? { added: [], removed: [] },
      regulations: { federal: federal[0] ?? null, states, ceilings },
      photoSearches: photoSearches[0] ?? { searches: [], gaps: [] },
    },
    problems,
  };
}
