import { describe, expect, it } from 'vitest';
import { readLicense, selectCommonsCandidates, toPlainText } from './commons';

const page = {
  pageid: 123,
  title: 'File:Eider pair.jpg',
  imageinfo: [
    {
      url: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Eider_pair.jpg?utm_source=api',
      descriptionurl: 'https://commons.wikimedia.org/wiki/File:Eider_pair.jpg',
      mime: 'image/jpeg',
      width: 1024,
      height: 768,
      extmetadata: {
        Artist: { value: '<a href="//example.org">Pat &amp; Sam</a>' },
        Credit: { value: 'Yukon Delta National Wildlife Refuge' },
        ImageDescription: { value: 'A pair of <i>eiders</i>' },
        License: { value: 'cc-by-2.0' },
        LicenseShortName: { value: 'CC BY 2.0' },
        // Commons sends many more than the ones that are read.
        UsageTerms: { value: 'Creative Commons Attribution 2.0' },
      },
    },
  ],
};

function pageWith(metadata: Record<string, { value: string }>, image: object = {}) {
  const [info] = page.imageinfo;
  const extmetadata = { ...info?.extmetadata, ...metadata };
  return { ...page, imageinfo: [{ ...info, ...image, extmetadata }] };
}

const select = (...pages: object[]) => selectCommonsCandidates({ query: { pages } }, 'king-eider');

describe('readLicense', () => {
  it('knows the accepted licenses', () => {
    expect(readLicense('cc0', 'CC0')).toBe('CC0-1.0');
    expect(readLicense('pd', 'Public domain')).toBe('public-domain');
    expect(readLicense('cc-by-2.0', 'CC BY 2.0')).toBe('CC-BY-2.0');
    expect(readLicense('cc-by-4.0', 'CC BY 4.0')).toBe('CC-BY-4.0');
  });

  it.each(['cc-by-sa-4.0', 'cc-by-nc-2.0', 'cc-by-nd-2.0', 'cc-by-3.0-de', 'gfdl', 'fal', ''])(
    'refuses %s',
    (code) => {
      expect(readLicense(code, code.toUpperCase())).toBeNull();
    },
  );
});

describe('selectCommonsCandidates', () => {
  it('copies the credits without the markup of the page', () => {
    expect(select(page).candidates).toEqual([
      {
        id: 'king-eider-commons-123',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Eider_pair.jpg',
        imageUrl:
          'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Eider_pair.jpg/960px-Eider_pair.jpg',
        author: 'Pat & Sam',
        license: 'CC-BY-2.0',
        attribution: 'Pat & Sam, CC BY 2.0, via Wikimedia Commons',
        credit: 'Yukon Delta National Wildlife Refuge',
        description: 'A pair of eiders',
        date: '',
        categories: '',
      },
    ]);
  });

  it('loads the largest smaller image, never the original file', () => {
    const [candidate] = select(pageWith({}, { width: 6000 })).candidates;
    expect(candidate?.imageUrl).toMatch(/Eider_pair\.jpg\/1280px-Eider_pair\.jpg$/);
    expect(select(pageWith({}, { width: 300 })).rejected).toEqual({ 'too small': 1 });
  });

  it('leaves out and counts files that DuckDeck may not use', () => {
    const { candidates, rejected } = select(
      pageWith({ License: { value: 'cc-by-sa-4.0' }, LicenseShortName: { value: 'CC BY-SA 4.0' } }),
      pageWith({ Artist: { value: '<span></span>' } }),
      pageWith({}, { mime: 'video/webm' }),
    );
    expect(candidates).toEqual([]);
    expect(rejected).toEqual({
      'license: CC BY-SA 4.0': 1,
      'no author': 1,
      'file type: video/webm': 1,
    });
  });
});

describe('toPlainText', () => {
  it('drops markup and reads characters written as codes', () => {
    expect(toPlainText('<b>Steller&#039;s</b>&nbsp;Eider')).toBe("Steller's Eider");
  });
});
