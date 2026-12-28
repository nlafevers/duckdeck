// @vitest-environment node
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { makeCuratedPhoto } from '../../src/content/fixtures';
import { sharedPhotosSchema } from '../../src/sharing/protocol';
import { addSharedPhotos, describeSharedPhotos } from './shared-photos';

/** Stands in for the database. */
function makeQuery(rows: { seq: number; observation: number; taxon: string }[]) {
  return (_sql: string, [after, limit]: readonly (string | number)[]) =>
    Promise.resolve(rows.filter(({ seq }) => seq > Number(after)).slice(0, Number(limit)));
}

const rows = [11, 22, 33, 44].map((observation, index) => ({
  seq: index + 1,
  observation,
  taxon: 'mallard',
}));

describe('addSharedPhotos', () => {
  it('adds each photo once, and none that the content already has', async () => {
    const curations = [{ photos: [makeCuratedPhoto(33)] }];
    const before = { after: 1, photos: [{ observation: 22, taxon: 'mallard' }] };
    const { list, added } = await addSharedPhotos(makeQuery(rows), before, curations, 2);
    expect(added).toEqual([{ observation: 44, taxon: 'mallard' }]);
    expect(list).toEqual({ after: 4, photos: [...before.photos, ...added] });

    // Somebody has looked at all of them. They do not come back.
    const next = await addSharedPhotos(makeQuery(rows), { after: 4, photos: [] }, []);
    expect(next.added).toEqual([]);
  });

  it('links the photos in the report', () => {
    const report = describeSharedPhotos(
      [{ observation: 44, taxon: 'mallard' }],
      [{ id: 'mallard', commonName: 'Mallard' }],
    );
    expect(report).toContain('1 new observation.');
    expect(report).toContain('- [Mallard](https://www.inaturalist.org/observations/44)');
  });
});

it('the list in the repository can be read', async () => {
  const text = await readFile('content/shared-photos.json', 'utf8');
  expect(() => sharedPhotosSchema.parse(JSON.parse(text))).not.toThrow();
});
