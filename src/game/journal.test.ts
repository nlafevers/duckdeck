import { describe, expect, it } from 'vitest';
import { makeAttempt, makeDeck, makePlayableManifest } from '../content/fixtures';
import { listJournal, recordSpecies } from './journal';

const manifest = makePlayableManifest();

/** Answers about one species: each entry is the number of the photo, negative for a miss. */
function answersFor(taxon: string, ...photos: number[]) {
  const ids = manifest.photos.filter((photo) => photo.taxon === taxon).map(({ id }) => id);
  return photos.map((photo) => {
    const card = manifest.cards.find((candidate) => candidate.photo === ids[Math.abs(photo) - 1]);
    if (!card) throw new Error('No such photo');
    return makeAttempt({ taxon, card: card.id, correct: photo > 0 });
  });
}

function isMastered(...photos: number[]): boolean {
  const records = recordSpecies(answersFor('mallard', ...photos), [manifest]);
  return records.get('mallard')?.mastered ?? false;
}

describe('recordSpecies', () => {
  it('needs four of the last five cards right, on three photos', () => {
    expect(isMastered(1, 2, 3, 1)).toBe(false);
    expect(isMastered(1, 2, 3, 1, 2)).toBe(true);
    expect(isMastered(1, 2, 3, -1, 2)).toBe(true);
    expect(isMastered(1, 2, 3, -1, -2)).toBe(false);
    expect(isMastered(1, 2, 1, 2, 1, 2)).toBe(false);
  });

  it('lets a player recover from early misses, and keeps what is mastered', () => {
    expect(isMastered(-1, -2, -3, 1, 2, 3, 1)).toBe(true);
    expect(isMastered(1, 2, 3, 1, 2, -1, -2, -3)).toBe(true);
  });

  it('asks for fewer photos when the species has fewer', () => {
    const [kept] = manifest.photos;
    if (!kept) throw new Error('The fixture has no photos');
    const small = {
      ...manifest,
      photos: manifest.photos.filter(({ id, taxon }) => taxon !== 'mallard' || id === kept.id),
    };
    const records = recordSpecies(answersFor('mallard', 1, 1, 1, 1, 1), [small]);
    expect(records.get('mallard')?.mastered).toBe(true);
  });

  it('ignores cards that are no longer in a pack', () => {
    const gone = makeAttempt({ taxon: 'mallard', card: 'gone' });
    expect(recordSpecies([gone], [manifest]).size).toBe(0);
  });
});

describe('listJournal', () => {
  it('gives a badge for a group when all of its species are mastered', () => {
    const attempts = ['mallard', 'redhead'].flatMap((taxon) => answersFor(taxon, 1, 2, 3, 1, 2));
    const journal = listJournal(makeDeck(manifest), recordSpecies(attempts, [manifest]));
    const badges = new Map(journal.map(({ group, hasBadge }) => [group, hasBadge]));
    expect(badges.get('diver')).toBe(true);
    expect(badges.get('dabbler')).toBe(false);
    expect(journal.find(({ group }) => group === 'dabbler')).toMatchObject({ masteredCount: 1 });
  });

  it('leaves out species without photos', () => {
    const photos = manifest.photos.filter(({ taxon }) => taxon !== 'redhead');
    const journal = listJournal(makeDeck({ ...manifest, photos }), new Map());
    expect(journal.map(({ group }) => group)).not.toContain('diver');
  });
});
