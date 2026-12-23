import { expect, test } from '@playwright/test';
import { z } from 'zod';
import { loadAnswers, photoStandIn, playPerfectRound, startAs } from './play';

test.use({ serviceWorkers: 'allow' });

test.beforeEach(async ({ context, page }) => {
  await context.route('https://inaturalist-open-data.s3.amazonaws.com/**', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: photoStandIn,
    }),
  );
  await page.goto('./');
  // The service worker has saved the app and answers for it.
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
});

test('a downloaded pack can be played without a connection, also after a reload', async ({
  context,
  page,
}) => {
  const answers = await loadAnswers(page);
  await page.getByRole('button', { name: 'Play offline' }).click();
  const pack = page.getByRole('region', { name: 'Ducks & Coots' });
  await pack.getByRole('button', { name: 'Download Atlantic Flyway' }).click();
  // Hundreds of photos take a while, even here.
  await expect(pack.getByText(/\d+ photos, on this device/)).toBeVisible({ timeout: 20_000 });

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('You are offline. Rounds use your downloaded photos.')).toBeVisible();
  await startAs(page, 'new to ducks');
  await playPerfectRound(page, answers);
  await expect(page.getByText('10 of 10 correct')).toBeVisible();
});

test('without a connection or downloads, the app opens and says what to do', async ({
  context,
  page,
}) => {
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(/too few downloaded photos/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Learning Mode' })).toBeDisabled();
});

test('the browser accepts DuckDeck as an app to install', async ({ context, page }) => {
  const session = await context.newCDPSession(page);
  const { installabilityErrors } = await session.send('Page.getInstallabilityErrors');
  // Playwright's windows are private ones, and some builds report that they never install anything.
  const problems = installabilityErrors.map(({ errorId }) => errorId);
  expect(problems.filter((id) => id !== 'in-incognito')).toEqual([]);

  const { errors, url, data = '' } = await session.send('Page.getAppManifest');
  expect(errors).toEqual([]);
  const manifest = z
    .object({ display: z.literal('standalone'), icons: z.array(z.object({ src: z.string() })) })
    .parse(JSON.parse(data));
  expect(manifest.icons).toHaveLength(4);
  const appleIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  for (const icon of [appleIcon ?? '', ...manifest.icons.map(({ src }) => src)]) {
    const response = await page.request.get(new URL(icon, url).href);
    expect(response.headers()['content-type']).toBe('image/png');
  }
});
