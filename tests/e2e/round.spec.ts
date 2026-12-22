import { expect, test, type Page } from '@playwright/test';
import { packManifestSchema } from '../../src/content/schema';

/** Stands in for every photo, so the tests do not depend on iNaturalist's servers. */
const photoStandIn = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="768">
  <rect width="1024" height="768" fill="#9bb"/><circle cx="512" cy="384" r="150" fill="#543"/>
</svg>`;

test.beforeEach(async ({ page }) => {
  await page.route('https://inaturalist-open-data.s3.amazonaws.com/**', (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: photoStandIn }),
  );
  await page.goto('./');
});

/** The answer to each photo in the pack that the site serves, by image URL. */
async function loadAnswers(page: Page): Promise<Map<string, string>> {
  const response = await page.request.get('packs/development.json');
  const { photos, taxa } = packManifestSchema.parse(await response.json());
  const names = new Map(taxa.map(({ id, commonName }) => [id, commonName]));
  return new Map(photos.map(({ imageUrl, taxon }) => [imageUrl, names.get(taxon) ?? '']));
}

function countAttempts(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const opening = indexedDB.open('duckdeck');
        opening.onerror = () => {
          reject(new Error('The database could not be opened'));
        };
        opening.onsuccess = () => {
          const count = opening.result.transaction('attempts').objectStore('attempts').count();
          count.onsuccess = () => {
            opening.result.close();
            resolve(count.result);
          };
        };
      }),
  );
}

test('home screen shows the DuckDeck name and a start button', async ({ page }) => {
  await expect(page).toHaveTitle('DuckDeck');
  await expect(page.getByRole('heading', { level: 1, name: 'DuckDeck' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start round' })).toBeEnabled();
});

test('a player plays a full round, and every answer is saved', async ({ page }) => {
  const answers = await loadAnswers(page);
  await page.getByRole('button', { name: 'Start round' }).click();

  for (let card = 1; card <= 10; card++) {
    await expect(page.getByText(`Card ${String(card)} of 10`)).toBeVisible();
    const photo = page.getByRole('img', { name: 'The bird to identify' });
    await expect(photo).toBeVisible();
    await expect(page.getByText(/^Photo: .*(CC BY|CC0)/)).toBeVisible();

    // Miss every fifth card.
    const right = answers.get((await photo.getAttribute('src')) ?? '') ?? '';
    const choices = page.getByRole('group', { name: 'Choices' }).getByRole('button');
    await expect(choices).toHaveCount(4);
    if (card % 5 === 0) {
      await choices.filter({ hasNotText: right }).first().click();
      await expect(page.getByRole('status')).toContainText(`Not quite. The answer is ${right}.`);
    } else {
      await choices.filter({ hasText: right }).click();
      await expect(page.getByRole('status')).toContainText(`Correct! The answer is ${right}.`);
    }

    // The way forward is on screen without scrolling.
    const next = page.getByRole('button', { name: card === 10 ? 'See results' : 'Next card' });
    await expect(next).toBeInViewport({ ratio: 1 });
    await next.click();
  }

  await expect(page.getByRole('heading', { name: 'Round complete' })).toBeVisible();
  await expect(page.getByText('8 of 10 correct')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Species to review' })).toBeVisible();
  expect(await countAttempts(page)).toBe(10);
});

test('flyway choices are kept after a reload, and the last one stays on', async ({ page }) => {
  await page.getByRole('button', { name: 'Flyways and packs' }).click();
  for (const flyway of ['Atlantic', 'Mississippi', 'Central']) {
    await page.getByRole('checkbox', { name: `${flyway} Flyway` }).uncheck();
  }
  await expect(page.getByRole('checkbox', { name: 'Pacific Flyway' })).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Add look-alikes from other flyways' }).check();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText('Pacific Flyway')).toBeVisible();

  await page.reload();
  await expect(page.getByText('Pacific Flyway')).toBeVisible();
  await page.getByRole('button', { name: 'Flyways and packs' }).click();
  await expect(page.getByRole('checkbox', { name: 'Pacific Flyway' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Atlantic Flyway' })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: /look-alikes/ })).toBeChecked();
});
