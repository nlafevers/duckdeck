import { expect, test, type Page } from '@playwright/test';

const disclaimer = 'For training only. Limits change every year';

async function openBagLimits(page: Page, state: string): Promise<void> {
  await page.goto('./');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Bag limits' }).click();
  await expect(page.getByRole('note')).toContainText(disclaimer);
  await page.getByRole('combobox', { name: 'State' }).selectOption(state);
}

test('a player changes a stored limit and confirms the table', async ({ page }) => {
  await openBagLimits(page, 'Maine');
  const ducks = page.getByRole('group', { name: 'Ducks', exact: true });
  await expect(ducks.getByRole('spinbutton', { name: 'Total a day' })).toHaveValue('6');
  const blackDucks = ducks.getByRole('spinbutton', { name: 'American Black Ducks' });
  await expect(blackDucks).toHaveValue('2');
  await expect(page.getByRole('region', { name: 'Birds without a season' })).toContainText(
    "Barrow's Goldeneye: Maine has a closed season for it.",
  );
  await expect(
    page.getByRole('link', { name: /Migratory game bird hunting seasons and bag limits/ }),
  ).toHaveAttribute('href', /^https:\/\/www\.maine\.gov\//);

  const confirm = page.getByRole('button', { name: 'Confirm these limits' });
  await confirm.click();
  await expect(page.getByRole('status')).toContainText('You confirmed these limits on');

  // A change needs a new confirmation.
  await blackDucks.fill('1');
  await expect(page.getByRole('status')).toContainText('and then confirm them');
  await confirm.click();
  await expect(page.getByRole('status')).toContainText('You confirmed these limits on');

  // The table is still there after a restart.
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Bag limits' }).click();
  await expect(blackDucks).toHaveValue('1');
  await expect(page.getByRole('status')).toContainText('You confirmed these limits on');
});

test('a player enters the limits of a place without stored ones', async ({ page }) => {
  await openBagLimits(page, 'Somewhere else');
  await expect(page.getByText('DuckDeck has no limits for this place yet')).toBeVisible();
  const confirm = page.getByRole('button', { name: 'Confirm these limits' });
  await expect(confirm).toBeDisabled();

  const ducks = page.getByRole('group', { name: 'Ducks', exact: true });
  await ducks.getByRole('spinbutton', { name: 'Total a day' }).fill('6');
  const add = page.getByRole('group', { name: 'Add a limit for one bird' });
  await add.getByRole('combobox', { name: 'Bird' }).selectOption('Mallard');
  await add.getByRole('checkbox', { name: 'Only hens' }).check();
  await add.getByRole('spinbutton', { name: 'A day' }).fill('2');
  await add.getByRole('button', { name: 'Add this limit' }).click();
  await expect(ducks.getByRole('spinbutton', { name: 'Mallard, hens' })).toHaveValue('2');

  await confirm.click();
  await expect(page.getByRole('status')).toContainText('You confirmed these limits on');
  await expect(page.getByRole('note')).toContainText(disclaimer);
});
