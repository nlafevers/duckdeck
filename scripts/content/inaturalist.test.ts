// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { countIdentifications } from '../../src/content/inaturalist';
import { buildObservationsUrl, countFormIdentifications, selectCandidates } from './inaturalist';

const query = { taxon: 'mallard', inaturalistTaxonId: 6930 };

function photo(id: number, license_code: string | null) {
  return {
    id,
    license_code,
    attribution: '(c) Pat Smith, some rights reserved (CC BY)',
    url: `https://inaturalist-open-data.s3.amazonaws.com/photos/${String(id)}/square.jpg`,
  };
}

function observation(photos: object[], overrides: object = {}) {
  return {
    id: 100,
    quality_grade: 'research',
    observed_on: '2025-01-15',
    taxon: { id: 6930, ancestor_ids: [1, 3, 6930] },
    user: { login: 'pats', name: 'Pat Smith' },
    annotations: [{ controlled_attribute_id: 9, controlled_value_id: 10 }],
    photos,
    ...overrides,
  };
}

const select = (...results: object[]) => selectCandidates({ total_results: 1, results }, query);

describe('buildObservationsUrl', () => {
  it('asks only for research-grade observations with CC0 or CC BY photos', () => {
    const url = new URL(buildObservationsUrl({ ...query, limit: 30, order: 'votes' }));
    expect(url.origin).toBe('https://api.inaturalist.org');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      taxon_id: '6930',
      quality_grade: 'research',
      photo_license: 'cc0,cc-by',
      per_page: '30',
      order_by: 'votes',
    });
  });

  it('can narrow the search by sex and place', () => {
    const url = new URL(
      buildObservationsUrl({ ...query, limit: 30, order: 'votes', sex: 'female', place: 97394 }),
    );
    expect(url.searchParams.get('term_id')).toBe('9');
    expect(url.searchParams.get('term_value_id')).toBe('10');
    expect(url.searchParams.get('place_id')).toBe('97394');
  });

  it('can ask for young birds, months, a word, and a later page', () => {
    const url = new URL(
      buildObservationsUrl({
        ...query,
        limit: 200,
        page: 3,
        order: 'votes',
        stage: 'juvenile',
        months: [7, 8],
        text: 'flight',
      }),
    );
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      term_id: '1',
      term_value_id: '8',
      page: '3',
      month: '7,8',
      q: 'flight',
    });
  });
});

describe('selectCandidates', () => {
  it('records the source, image, author, license, and attribution', () => {
    expect(select(observation([photo(7, 'cc-by')])).candidates).toEqual([
      {
        taxon: 'mallard',
        photoId: 7,
        sourceUrl: 'https://www.inaturalist.org/observations/100',
        imageUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/7/large.jpg',
        author: 'Pat Smith',
        license: 'CC-BY-4.0',
        attribution: '(c) Pat Smith, some rights reserved (CC BY)',
        observedOn: '2025-01-15',
        identifications: { agreeing: 0, disagreeing: 0 },
        sex: 'female',
        lifeStage: null,
      },
    ]);
  });

  it('credits the author of a CC0 photo, by login when there is no name', () => {
    const [candidate] = select(
      observation([photo(7, 'cc0')], { user: { login: 'pats', name: null } }),
    ).candidates;
    expect(candidate).toMatchObject({
      license: 'CC0-1.0',
      author: 'pats',
      attribution: 'pats, no rights reserved (CC0)',
    });
  });

  it.each([
    ['cc-by-sa', 'license: cc-by-sa'],
    ['cc-by-nc', 'license: cc-by-nc'],
    ['cc-by-nd', 'license: cc-by-nd'],
    ['cc-by-nc-sa', 'license: cc-by-nc-sa'],
    ['cc-by-nc-nd', 'license: cc-by-nc-nd'],
    [null, 'license: all rights reserved'],
  ])('rejects the license %s', (license, reason) => {
    expect(select(observation([photo(7, license)]))).toMatchObject({
      candidates: [],
      rejected: { [reason]: 1 },
    });
  });

  it('checks each photo of an observation separately', () => {
    const result = select(observation([photo(7, 'cc-by'), photo(8, 'cc-by-nc')]));
    expect(result.candidates.map(({ photoId }) => photoId)).toEqual([7]);
    expect(result.rejected).toEqual({ 'license: cc-by-nc': 1 });
  });

  it('rejects observations that are not research grade or show another taxon', () => {
    const result = select(
      observation([photo(7, 'cc-by')], { quality_grade: 'needs_id' }),
      observation([photo(8, 'cc-by')], { taxon: { id: 6924, ancestor_ids: [1, 3, 6924] } }),
    );
    expect(result.candidates).toEqual([]);
    expect(result.rejected).toEqual({ 'not research grade': 1, 'different taxon': 1 });
  });

  it('leaves out photos that are already in the content', () => {
    const response = {
      total_results: 1,
      results: [observation([photo(7, 'cc0'), photo(8, 'cc0')])],
    };
    const result = selectCandidates(response, query, new Set([7]));
    expect(result.candidates.map(({ photoId }) => photoId)).toEqual([8]);
    expect(result.rejected).toEqual({ 'already in the content': 1 });
  });

  it('rejects images outside the open data bucket', () => {
    const url = 'https://static.inaturalist.org/photos/7/square.jpg';
    expect(select(observation([{ ...photo(7, 'cc-by'), url }])).rejected).toEqual({
      'not in the open data images': 1,
    });
  });
});

describe('countIdentifications', () => {
  const user = { login: 'pats' };
  const mallard = { id: 6930, ancestor_ids: [1, 3, 6930] };
  const northAmericanMallard = { id: 236935, ancestor_ids: [1, 3, 6930, 236935] };
  const duck = { id: 3, ancestor_ids: [1, 3] };
  const gadwall = { id: 7, ancestor_ids: [1, 3, 7] };

  function identify(login: string, taxon: typeof mallard, overrides: object = {}) {
    return { current: true, user: { login }, taxon, disagreement: false, ...overrides };
  }
  const count = (...identifications: ReturnType<typeof identify>[]) =>
    countIdentifications({ user, identifications }, 6930);

  it('counts other people who name the species or a subspecies', () => {
    expect(count(identify('ann', mallard), identify('bo', northAmericanMallard))).toEqual({
      agreeing: 2,
      disagreeing: 0,
    });
  });

  it('leaves out the observer, and names that were withdrawn', () => {
    expect(
      count(
        identify('pats', mallard),
        identify('ann', mallard),
        identify('bo', gadwall, { current: false }),
      ),
    ).toEqual({ agreeing: 1, disagreeing: 0 });
  });

  it('counts someone who names another species as disagreeing', () => {
    expect(count(identify('ann', mallard), identify('bo', gadwall))).toEqual({
      agreeing: 1,
      disagreeing: 1,
    });
  });

  it('counts a broader name only when the person says that the species is wrong', () => {
    expect(count(identify('ann', mallard), identify('bo', duck))).toEqual({
      agreeing: 1,
      disagreeing: 0,
    });
    expect(count(identify('ann', mallard), identify('bo', duck, { disagreement: true }))).toEqual({
      agreeing: 1,
      disagreeing: 1,
    });
  });
});

describe('countFormIdentifications', () => {
  const species = 59220;
  const lineage = [1, 3, species];
  const cackling = { id: species, ancestor_ids: lineage };
  const aleutian = { id: 179299, ancestor_ids: [...lineage, 179299] };
  const minima = { id: 117761, ancestor_ids: [...lineage, 117761] };
  const richardsons = { id: 117760, ancestor_ids: [...lineage, 117760] };
  const cross = { id: 9, ancestor_ids: [...lineage, 9], rank: 'infrahybrid' };
  const listedForm = { shortName: '', scientificName: '', fieldMarks: [], sources: [] };
  const taxon = {
    inaturalistTaxonId: species,
    forms: {
      listed: [
        { ...listedForm, id: 'aleutian', commonName: 'Aleutian', inaturalistTaxonId: 179299 },
        { ...listedForm, id: 'minima', commonName: 'Small', inaturalistTaxonId: 117761 },
      ],
      hasOthers: true,
    },
  };

  function count(form: string, ...names: { taxon: typeof cackling; disagreement?: boolean }[]) {
    const identifications = names.map((name, index) => ({
      current: true,
      user: { login: `person-${String(index)}` },
      ...name,
    }));
    return countFormIdentifications({ user: { login: 'pats' }, identifications }, taxon, form);
  }

  it('counts people who name the form, and people who name another one', () => {
    expect(count('aleutian', { taxon: aleutian }, { taxon: aleutian }, { taxon: minima })).toEqual({
      agreeing: 2,
      disagreeing: 1,
    });
  });

  it('takes a form that is not listed as one of the others', () => {
    expect(count('other', { taxon: richardsons }, { taxon: aleutian })).toEqual({
      agreeing: 1,
      disagreeing: 1,
    });
  });

  it('counts a cross between two forms as disagreeing', () => {
    expect(count('other', { taxon: cross })).toEqual({ agreeing: 0, disagreeing: 1 });
  });

  it('counts someone who names only the species when they say that the form is wrong', () => {
    expect(count('minima', { taxon: cackling }, { taxon: minima })).toEqual({
      agreeing: 1,
      disagreeing: 0,
    });
    expect(count('minima', { taxon: cackling, disagreement: true })).toEqual({
      agreeing: 0,
      disagreeing: 1,
    });
  });
});
