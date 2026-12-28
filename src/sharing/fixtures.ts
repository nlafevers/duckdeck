/** What iNaturalist says about an observation of a Mallard, which one other person agrees with. */
export function makeObservation(overrides: object = {}) {
  const taxon = { id: 6930, ancestor_ids: [1, 3, 6888, 6930] };
  return {
    quality_grade: 'research',
    captive: false,
    taxon,
    user: { login: 'pats' },
    identifications: [
      { current: true, user: { login: 'pats' }, taxon },
      { current: true, user: { login: 'kim' }, taxon },
    ],
    photos: [{ license_code: 'cc-by' }, { license_code: 'cc-by-nc' }],
    ...overrides,
  };
}
