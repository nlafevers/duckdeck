import { findIntegrityProblems } from '../../src/content/integrity';
import { contentDir, loadContent } from './load';

/** Returns every problem in a content directory: schema errors first, then broken references. */
export async function validateContent(dir: string = contentDir): Promise<string[]> {
  const { library, problems } = await loadContent(dir);
  // Records that fail their schema are left out, so reference checks would only add noise.
  return problems.length > 0 ? problems : findIntegrityProblems(library);
}
