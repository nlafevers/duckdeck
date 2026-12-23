import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import * as prettier from 'prettier';
import { toCards, toPhotos } from '../../src/content/curation';
import type { FittedDifficulty } from '../../src/content/schema';
import { toRecords } from '../../src/engine/corrections';
import { listEngineCards } from '../../src/game/deck';
import { contentDir, loadContent } from '../content/load';
import { fitAnswerFiles, formatFitReport, sortFiles } from './fit';
import { loadCodes, loadReceivedFiles, readFolderArgument } from './folder';

const folder = readFolderArgument('npm run answers:fit -- <folder with answer files>');
const { library, problems } = await loadContent();
if (problems.length > 0) {
  console.error(`The content has problems:\n${problems.join('\n')}`);
  process.exit(1);
}
const { files, refused } = sortFiles(await loadReceivedFiles(folder), await loadCodes(folder));
if (files.length === 0) {
  console.error(
    [
      `${folder} has no answer files from invited testers.`,
      ...refused.map(({ name, reason }) => `- ${name}: ${reason}`),
    ].join('\n'),
  );
  process.exit(1);
}

const { taxa, curations } = library;
const photos = curations.flatMap(toPhotos);
const result = fitAnswerFiles(
  files,
  listEngineCards([{ taxa, photos, cards: toCards(curations) }]),
  new Map(taxa.map((taxon) => [taxon.id, taxon])),
);
const urls = new Map(photos.map(({ id, sourceUrl }) => [id, sourceUrl]));
console.log(formatFitReport(result, refused, urls));

const fitted: FittedDifficulty = {
  testers: result.testers - result.newTesters,
  answers: result.counted.length,
  difficulty: toRecords(result.corrections),
};
const file = path.join(contentDir, 'difficulty.json');
const options = await prettier.resolveConfig(file);
await writeFile(
  file,
  await prettier.format(JSON.stringify(fitted), { ...options, filepath: file }),
);
console.log(`\nWrote ${path.relative(process.cwd(), file)}. Raise the pack version next.`);
