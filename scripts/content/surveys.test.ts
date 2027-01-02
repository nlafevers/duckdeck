// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildPackManifest } from '../../src/content/manifest';
import { buildDeck } from '../../src/game/deck';
import { isSurveyable, listSurveyPhotos } from '../../src/survey/survey';
import { loadContent } from './load';

const { library } = await loadContent();
const manifests = library.packs.map(({ id }) => buildPackManifest(library, id, '1.0.0'));
const flyways = library.regionSets
  .flatMap(({ regions }) => regions)
  .filter(({ kind }) => kind === 'flyway')
  .map(({ id }) => id);

describe('surveys', () => {
  it.each(flyways)('have enough photos of every pack in %s', (flyway) => {
    for (const { pack } of manifests) {
      const deck = buildDeck(manifests, {
        flyways: [flyway],
        packs: [pack.id],
        distantLookAlikes: false,
      });
      for (const sexes of [false, true]) {
        const photos = listSurveyPhotos(deck, { sexes });
        expect(isSurveyable(photos), pack.id).toBe(true);
        expect(new Set(photos.map(({ card }) => card.photo)).size, pack.id).toBeGreaterThan(40);
      }
    }
  });

  it('have photos with several birds for most species', () => {
    const cards = manifests.flatMap((manifest) => manifest.cards);
    const flocks = new Set(cards.filter(({ birds = 0 }) => birds > 1).map(({ photo }) => photo));
    const taxa = new Set(
      manifests
        .flatMap(({ photos }) => photos)
        .filter(({ id }) => flocks.has(id))
        .map(({ taxon }) => taxon),
    );
    expect(taxa.size).toBeGreaterThan(library.taxa.length * 0.75);
  });
});
