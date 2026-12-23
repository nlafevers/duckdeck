import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { contentDir } from './load';

/** The image URL of an accepted photo that has no file size after it yet. */
const missingSize = /^( *)"imageUrl": "(https:[^"]+)",\n(?! *"bytes")/gm;

async function readSize(imageUrl: string): Promise<number> {
  const response = await fetch(imageUrl, { method: 'HEAD' });
  const bytes = Number(response.headers.get('content-length'));
  if (!response.ok || !(bytes > 0)) {
    throw new Error(`${imageUrl} has no size (HTTP ${String(response.status)})`);
  }
  return bytes;
}

// The files are changed as text, so that everything else in them stays as it was written.
const folder = path.join(contentDir, 'curation');
let added = 0;
for (const name of (await readdir(folder)).filter((file) => file.endsWith('.json')).sort()) {
  const file = path.join(folder, name);
  const content = await readFile(file, 'utf8');
  const urls = [...content.matchAll(missingSize)].map(([, , url = '']) => url);
  if (urls.length === 0) continue;
  const entries = await Promise.all(urls.map(async (url) => [url, await readSize(url)] as const));
  const sizes = new Map(entries);
  await writeFile(
    file,
    content.replace(
      missingSize,
      (line, indent: string, url: string) =>
        `${line}${indent}"bytes": ${String(sizes.get(url))},\n`,
    ),
  );
  added += urls.length;
}
console.log(`Added the size of ${String(added)} photos.`);
