import { expect, test } from '@playwright/test';

test('home screen shows the DuckDeck name and a disabled start button', async ({ page }) => {
  await page.goto('./');
  await expect(page).toHaveTitle('DuckDeck');
  await expect(page.getByRole('heading', { level: 1, name: 'DuckDeck' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start round' })).toBeDisabled();
  await expect(page.getByText('Coming soon')).toBeVisible();
});
