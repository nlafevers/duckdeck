import { expect, test } from '@playwright/test';
import { licenseLinks } from '../../src/content/licenses';
import { packManifestSchema } from '../../src/content/schema';

test('every photo of the installed pack is credited with its license', async ({ page }) => {
  await page.goto('./');
  const response = await page.request.get('packs/ducks-and-coots.json');
  const { photos, taxa } = packManifestSchema.parse(await response.json());
  await page.getByRole('button', { name: 'Photo credits' }).click();
  await expect(page.getByText(`${String(photos.length)} photos by`)).toBeVisible();

  // Open every species, so that all credits can be seen.
  const species = page.getByRole('region', { name: 'Photos' }).locator('details');
  for (const entry of await species.all()) await entry.locator('summary').click();
  for (const { sourceUrl, attribution, license, taxon } of photos) {
    const name = taxa.find(({ id }) => id === taxon)?.commonName ?? '';
    const credit = species
      .filter({ has: page.locator('summary').getByText(name, { exact: true }) })
      .getByRole('listitem')
      .filter({ has: page.locator(`a[href="${sourceUrl}"]`) })
      .filter({ hasText: attribution });
    await expect(credit.first()).toBeVisible();
    await expect(
      credit.first().getByRole('link', { name: licenseLinks[license].name }),
    ).toHaveAttribute('href', licenseLinks[license].url);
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
