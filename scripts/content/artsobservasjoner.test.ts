import { describe, expect, it } from 'vitest';
import { selectNorwegianCandidates } from './artsobservasjoner';

const photo = {
  identifier: 'https://www.artsobservasjoner.no/MediaLibrary/2025/7/abc_image.jpg',
  license: 'http://creativecommons.org/licenses/by/4.0/',
  rightsHolder: 'Kari  Nordmann',
};
const observation = {
  key: 123,
  eventDate: '2025-06-21',
  sex: 'Female',
  recordedBy: 'Kari Nordmann|Ola Nordmann',
  identificationVerificationStatus: 'validated',
  identificationRemarks: 'Validator: Per Hansen',
  dynamicProperties: '{"Activity":"Forage","ValidationStatus":"Approved Media"}',
  media: [photo],
};

const select = (...results: object[]) =>
  selectNorwegianCandidates({ endOfRecords: true, results }, 'stellers-eider');

describe('selectNorwegianCandidates', () => {
  it('copies the credits and the name of the validator', () => {
    expect(select(observation)).toEqual({
      candidates: [
        {
          id: 'stellers-eider-gbif-123-e0f654',
          sourceUrl: 'https://www.gbif.org/occurrence/123',
          imageUrl:
            'https://api.gbif.org/v1/image/cache/occurrence/123/media/e0f65449bb04bbcc8a7ea38edc437450',
          author: 'Kari Nordmann',
          license: 'CC-BY-4.0',
          attribution: 'Kari Nordmann, CC BY 4.0, via Artsobservasjoner',
          validator: 'Per Hansen',
          date: '2025-06-21',
          sex: 'Female',
          age: '',
          activity: 'Forage',
          note: '',
        },
      ],
      rejected: {},
    });
  });

  it.each([
    'http://creativecommons.org/licenses/by-sa/4.0/',
    'http://creativecommons.org/licenses/by-nc-sa/4.0/',
    undefined,
  ])('goes by the license of the photo, and refuses %s', (license) => {
    const other = { ...observation, license: photo.license, media: [{ ...photo, license }] };
    expect(select(other).candidates).toEqual([]);
    expect(Object.values(select(other).rejected)).toEqual([1]);
  });

  it.each([
    ['nobody approved it', { identificationVerificationStatus: undefined }],
    ['nobody is named', { identificationRemarks: undefined }],
    ['the photographer approved it', { identificationRemarks: 'Validator: Kari Nordmann' }],
    ['another observer approved it', { identificationRemarks: 'Validator: Ola Nordmann' }],
    ['the report was approved', { dynamicProperties: '{"ValidationStatus":"Approved Report"}' }],
  ])('names no validator when %s', (_, change) => {
    const [candidate] = select({ ...observation, ...change }).candidates;
    expect(candidate).toBeDefined();
    expect(candidate).not.toHaveProperty('validator');
  });
});
