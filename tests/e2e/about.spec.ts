import { expect, test } from '@playwright/test';
import { licenseLinks } from '../../src/content/licenses';
import { packManifestSchema } from '../../src/content/schema';
import { sitePackIds } from '../../src/packs/site-packs';

test('every photo of the installed packs is credited with its license', async ({ page }) => {
  await page.goto('./');
  const manifests = await Promise.all(
    sitePackIds.map(async (id) => {
      const response = await page.request.get(`packs/${id}.json`);
      return packManifestSchema.parse(await response.json());
    }),
  );
  const photos = manifests.flatMap((manifest) => manifest.photos);
  const taxa = manifests.flatMap((manifest) => manifest.taxa);
  await page.getByRole('button', { name: 'Photo credits' }).click();
  await expect(page.getByText(`${String(photos.length)} photos by`)).toBeVisible();

  // Open every species, so that all credits can be seen.
  const species = page.getByRole('region', { name: 'Photos' }).locator('details');
  for (const entry of await species.all()) await entry.locator('summary').click();
  // Reads them all at once, because asking for each of the hundreds of credits takes too long.
  const credits = await species.evaluateAll((entries) =>
    entries.map((entry) => ({
      name: entry.querySelector('summary')?.textContent ?? '',
      items: [...entry.querySelectorAll('li')].map((item) => ({
        visible: item.checkVisibility(),
        text: item.textContent,
        links: [...item.querySelectorAll('a')].map(({ href, textContent }) => ({
          href,
          name: textContent,
        })),
      })),
    })),
  );
  for (const { id, sourceUrl, attribution, license, taxon } of photos) {
    const name = taxa.find((entry) => entry.id === taxon)?.commonName ?? '';
    const credit = credits
      .filter((entry) => entry.name.includes(name))
      .flatMap(({ items }) => items)
      .find(
        ({ text, links }) =>
          text.includes(attribution) && links.some(({ href }) => href === sourceUrl),
      );
    expect(credit?.visible, id).toBe(true);
    const { name: licenseName, url } = licenseLinks[license];
    expect(credit?.links, id).toContainEqual({ href: url, name: licenseName });
  }
});

test.describe('without a connection', () => {
  test.use({ serviceWorkers: 'allow' });

  test('the about screen, the credits, and the software licenses open', async ({
    context,
    page,
  }) => {
    await page.goto('./');
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await context.setOffline(true);
    await page.reload();
    await page.getByRole('button', { name: 'About DuckDeck' }).click();
    await expect(page.getByRole('heading', { name: 'For training only' })).toBeVisible();

    const opened = page.waitForEvent('popup');
    await page.getByRole('link', { name: 'other open-source software' }).click();
    await expect((await opened).getByText('Copyright (c) Meta Platforms')).toBeVisible();

    await page.getByRole('button', { name: 'See the photo credits' }).click();
    await expect(page.getByRole('heading', { name: 'Credits' })).toBeVisible();
  });
});
