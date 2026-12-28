import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import * as prettier from 'prettier';
import { contentDir } from './load';

/** Writes a content file the way that Prettier formats it. */
export async function writeContent(name: string, content: unknown): Promise<void> {
  const file = path.join(contentDir, name);
  const options = await prettier.resolveConfig(file);
  const json = JSON.stringify(content, null, 2);
  await writeFile(file, await prettier.format(json, { ...options, filepath: file }));
}
