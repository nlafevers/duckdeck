import { expect, test } from '@playwright/test';
import { photoSite } from '../../src/packs/site-packs';
import { fileReport, photoStandIn, watchSurvey } from './play';

test.beforeEach(async ({ page }) => {
  await page.route(`${photoSite}**`, (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: photoStandIn }),
  );
});

test('a player reports the species, sexes, and numbers of a survey', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Survey Challenge Mode' }).click();
  await page.getByRole('radio', { name: '5', exact: true }).check();
  await page.getByRole('checkbox', { name: /Count drakes and hens apart/ }).check();
  await page.getByRole('button', { name: 'Start the survey' }).click();

  const totals = await watchSurvey(page, 5);
  await expect(page.getByRole('heading', { name: 'What was there?' })).toBeVisible();
  await fileReport(page, totals);

  await expect(page.getByRole('heading', { name: 'A perfect report!' })).toBeVisible();
  await expect(page.getByText('Badge earned: Perfect report, 5 photos')).toBeVisible();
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

  const [seen = ['', {}], ...missed] = await watchSurvey(page, 10);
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
