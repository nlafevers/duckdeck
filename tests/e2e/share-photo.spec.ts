import { expect } from '@playwright/test';
import { serviceUrl } from '../../src/account/service';
import type { Verdict } from '../../src/sharing/protocol';
import { createAccount, test } from './device';

test('a player shares a photo only after it has a license that fits', async ({
  context,
  openDevice,
}) => {
  const { page } = await openDevice(context);
  // Stands in for the service, which would ask iNaturalist.
  let verdict: Verdict = { result: 'license' };
  await page.route(`${serviceUrl}/photos`, (route) => route.fulfill({ json: verdict }));
  await createAccount(page);
  await page.getByRole('button', { name: 'Done' }).click();

  await page.getByRole('button', { name: 'Share your photos' }).click();
  const link = page.getByRole('textbox', { name: 'Link to your observation' });
  await link.fill('https://www.inaturalist.org/observations/987654');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('nothing was shared');
  await expect(page.getByRole('region', { name: 'Shared from this device' })).toHaveCount(0);

  verdict = { result: 'shared', taxon: 'mallard', photos: 1, agreeing: 2 };
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Thank you!');
  await page.reload();
  await page.getByRole('button', { name: 'Share your photos' }).click();
  await expect(page.getByRole('region', { name: 'Shared from this device' })).toContainText(
    'Mallard: not in the game yet',
  );
});
