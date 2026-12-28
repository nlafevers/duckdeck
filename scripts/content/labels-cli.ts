import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import * as prettier from 'prettier';
import { countIdentifications } from '../../src/content/inaturalist';
import { canReturn, countPeopleNeeded, isFormAgreed, judgeLabel } from '../../src/content/labels';
import type { CuratedPhoto } from '../../src/content/schema';
import { countFormIdentifications, fetchObservations } from './inaturalist';
import { contentDir, loadContent } from './load';

/*
 * Counts again how many people agree on every iNaturalist photo, also on those that are held back,
 * and sets the label status that follows from it (D-067).
 */

const observationId = ({ sourceUrl }: CuratedPhoto) => Number(sourceUrl.split('/').at(-1));

const { library, problems } = await loadContent();
if (problems.length > 0) {
  console.error(`The content has problems:\n${problems.join('\n')}`);
  process.exit(1);
}
const { taxa, curations } = library;
const ids = curations
  .flatMap(({ photos }) => photos)
  .filter(({ source }) => source === 'inaturalist')
  .map(observationId);
const observations = await fetchObservations([...new Set(ids)]);
const checked = new Date().toISOString().slice(0, 10);
const notes: string[] = [];

for (const { taxon: taxonId, photos } of curations) {
  const taxon = taxa.find(({ id }) => id === taxonId);
  if (!taxon) continue;
  const judged = photos.map((photo): CuratedPhoto => {
    if (photo.source !== 'inaturalist' || taxon.inaturalistTaxonId === null) return photo;
    const observation = observations.get(observationId(photo));
    const identifications = {
      ...(observation
        ? countIdentifications(observation, taxon.inaturalistTaxonId)
        : { agreeing: 0, disagreeing: 0 }),
      checked,
    };
    const { form } = photo.tags;
    const formIdentifications = form !== undefined && {
      ...(observation
        ? countFormIdentifications(observation, taxon, form)
        : { agreeing: 0, disagreeing: 0 }),
      checked,
    };
    const labelStatus = judgeLabel({ ...photo, identifications }, taxon);
    const { agreeing, disagreeing } = identifications;
    const needed = String(countPeopleNeeded(photo, taxon));
    const count = `${String(agreeing)} of ${needed} agree, ${String(disagreeing)} disagree`;
    if (!observation) notes.push(`${photo.id}: is no longer on iNaturalist`);
    if (labelStatus === 'unverified' && !photo.heldBack) {
      notes.push(`${photo.id}: hold it back or remove it (${count})`);
    } else if (labelStatus !== photo.labelStatus) {
      notes.push(`${photo.id}: is now ${labelStatus} (${count})`);
    }
    const judgedPhoto: CuratedPhoto = {
      ...photo,
      labelStatus,
      identifications,
      ...(formIdentifications && { formIdentifications }),
    };
    if (canReturn(judgedPhoto)) {
      const before = String(judgedPhoto.doubt?.agreeing);
      notes.push(`${photo.id}: can return (${count}, and ${before} did when players doubted it)`);
    }
    if (formIdentifications && !isFormAgreed(judgedPhoto)) {
      const { agreeing, disagreeing } = formIdentifications;
      const count = `${String(agreeing)} agree, ${String(disagreeing)} disagree`;
      notes.push(`${photo.id}: remove the form ${form} (${count})`);
    }
    return judgedPhoto;
  });
  const file = path.join(contentDir, 'curation', `${taxonId}.json`);
  const options = await prettier.resolveConfig(file);
  const json = JSON.stringify({ taxon: taxonId, photos: judged }, null, 2);
  await writeFile(file, await prettier.format(json, { ...options, filepath: file }));
}

console.log(`Checked the labels of ${String(ids.length)} photos.`);
if (notes.length > 0) console.log(notes.map((note) => `- ${note}`).join('\n'));
