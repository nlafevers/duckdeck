import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { readTesterCode } from '../../src/game/tester-code';
import type { ReceivedFile } from './fit';

/*
 * The folder with testers' files and the list of codes. It belongs outside the repository, which is
 * public. Git ignores `answers/`, in case someone keeps it here anyway.
 */

const codesFile = 'codes.txt';

/** The folder given on the command line. */
export function readFolderArgument(usage: string): string {
  const folder = process.argv[2];
  if (!folder) {
    console.error(`Usage: ${usage}`);
    process.exit(1);
  }
  return path.resolve(folder);
}

/** The codes of invited testers, one on each line. Anything after a code is a note. */
export async function loadCodes(folder: string): Promise<Set<string>> {
  let text = '';
  try {
    text = await readFile(path.join(folder, codesFile), 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  return new Set(text.split('\n').flatMap((line) => readTesterCode(line.slice(0, 9)) ?? []));
}

export async function addCodes(folder: string, codes: readonly string[]): Promise<string> {
  await mkdir(folder, { recursive: true });
  const file = path.join(folder, codesFile);
  await writeFile(file, codes.map((code) => `${code}\n`).join(''), { flag: 'a' });
  return file;
}

export async function loadReceivedFiles(folder: string): Promise<ReceivedFile[]> {
  const names = (await readdir(folder)).filter(
    (name) => /\.(txt|json)$/i.test(name) && name !== codesFile,
  );
  return Promise.all(
    names
      .sort()
      .map(async (name) => ({ name, text: await readFile(path.join(folder, name), 'utf8') })),
  );
}
