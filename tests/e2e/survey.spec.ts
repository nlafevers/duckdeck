import { expect, test, type Page } from '@playwright/test';
import { packManifestSchema } from '../../src/content/schema';
import { sexesLookAlike } from '../../src/content/traits';
import { photoSite } from '../../src/packs/site-packs';
import { photoStandIn } from './play';

test.beforeEach(async ({ page }) => {
  await page.route(`${photoSite}**`, (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: photoStandIn }),
  );
});

/** What a surveyor would write down about a photo, such as { Drakes: 2, Hens: 1 }. */
interface Sighting {
  name: string;
  counts: Record<string, number>;
}

/** The birds in each photo of the core pack, by image URL. */
async function loadSightings(page: Page): Promise<Map<string, Sighting>> {
  const response = await page.request.get('packs/ducks-and-coots.json');
  const { photos, cards, taxa } = packManifestSchema.parse(await response.json());
  const byId = new Map(taxa.map((taxon) => [taxon.id, taxon]));
  return new Map(
    cards.flatMap(({ photo: id, birds, drakes }) => {
      const photo = photos.find((other) => other.id === id);
      const taxon = byId.get(photo?.taxon ?? '');
      if (!photo || !taxon || birds === undefined) return [];
      const males = drakes ?? (photo.tags.sex === 'male' ? birds : 0);
      const counts: Record<string, number> = sexesLookAlike(taxon)
        ? { Birds: birds }
        : { Drakes: males, Hens: birds - males };
      return [[photo.imageUrl, { name: taxon.commonName, counts }]];
    }),
  );
}

/** Watches the photos, and adds up the birds in them. */
async function watch(page: Page, length: number): Promise<Map<string, Record<string, number>>> {
  const sightings = await loadSightings(page);
  const totals = new Map<string, Record<string, number>>();
  for (let number = 1; number <= length; number++) {
    await expect(page.getByText(`Photo ${String(number)} of ${String(length)}`)).toBeVisible();
    const photo = page.getByRole('img', { name: 'The birds to count' });
    await expect(photo).toBeVisible();
    const sighting = sightings.get((await photo.getAttribute('src')) ?? '');
    if (!sighting) throw new Error('The photo has not been counted');
    const total = totals.get(sighting.name) ?? {};
    for (const [kind, count] of Object.entries(sighting.counts)) {
      total[kind] = (total[kind] ?? 0) + count;
    }
    totals.set(sighting.name, total);
    const next = page.getByRole('button', { name: /Next photo|Write the report/ });
    await expect(next).toBeInViewport({ ratio: 1 });
    await next.click();
  }
  return totals;
}

test('a player reports the species, sexes, and numbers of a survey', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Survey Challenge Mode' }).click();
  await page.getByRole('radio', { name: '5', exact: true }).check();
  await page.getByRole('checkbox', { name: /Count drakes and hens apart/ }).check();
  await page.getByRole('button', { name: 'Start the survey' }).click();

  const totals = await watch(page, 5);
  await expect(page.getByRole('heading', { name: 'What was there?' })).toBeVisible();
  for (const [name, counts] of totals) {
    for (const [kind, count] of Object.entries(counts)) {
      await page.getByRole('textbox', { name: `${name}: ${kind}` }).fill(String(count));
    }
  }
  await page.getByRole('button', { name: 'File the report' }).click();

  await expect(page.getByRole('heading', { name: 'A perfect report!' })).toBeVisible();
  await expect(page.getByRole('row')).toHaveCount(totals.size + 1);
  await expect(page.getByRole('img')).toHaveCount(5);

  // The points are still there after a restart.
  await page.reload();
  await expect(page.getByRole('button', { name: 'Survey Challenge Mode' })).toContainText(
    /\d points/,
  );
});

test('a report with typed names loses points for a missed species', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Survey Challenge Mode' }).click();
  await page.getByRole('radio', { name: '10', exact: true }).check();
  await page.getByRole('radio', { name: 'Type the names' }).check();
  await page.getByRole('button', { name: 'Start the survey' }).click();

  const [seen = ['', {}], ...missed] = await watch(page, 10);
  const [name, counts] = seen;
  await page.getByRole('textbox', { name: 'Species name' }).fill(name);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  const birds = Object.values(counts).reduce((sum, count) => sum + count, 0);
  await page.getByRole('textbox', { name: `${name}: Birds` }).fill(String(birds));
  await page.getByRole('button', { name: 'File the report' }).click();

  await expect(page.getByRole('row', { name: new RegExp(`^${name}.*100%$`) })).toBeVisible();
  const review = page.getByRole('region', { name: 'Species to review' });
  for (const [other] of missed) await expect(review).toContainText(other);
});
