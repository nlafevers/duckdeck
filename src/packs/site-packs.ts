/** The packs that the site builds and the app offers, in the order shown to players. */
export const sitePackIds: readonly string[] = [
  'ducks-and-coots',
  'geese-and-brant',
  'swans-and-cranes',
  'marsh-birds',
  'loons-grebes-and-cormorants',
];

/**
 * Raise this for larger changes to the site's packs. The site build adds a mark of the content, so
 * that smaller changes show too. The answer log records the version.
 */
export const sitePackVersion = '1.3.0';

/** Where the site's photos are (D-074). Development uses the originals instead. */
export const photoSite = 'https://duckdeck-photos.obnubil8.click/';
