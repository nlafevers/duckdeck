import { expect, type Page } from '@playwright/test';
import { serviceUrl } from '../../src/account/service';
import { reviewFile, uncertainPhotosSchema } from '../../src/review/protocol';
import { createAccount, test } from './device';

const openReview = (page: Page) => page.getByRole('button', { name: 'Help name photos' }).click();
const photo = (page: Page) => page.getByRole('img', { name: 'The bird to name' });

test('players with an account name photos whose bird is not certain', async ({
  context,
  openDevice,
}) => {
  const { page, sent } = await openDevice(context);
  const list = await page.request.get(reviewFile);
  const photos = uncertainPhotosSchema.parse(await list.json());
  const [first, second] = photos;
  if (!first || !second) throw new Error('There are uncertain photos');

  await openReview(page);
  await expect(page.getByText('You need a DuckDeck account')).toBeVisible();
  expect(sent).toEqual([]);
  await page.getByRole('button', { name: 'Home' }).click();
  await createAccount(page);
  await page.getByRole('button', { name: 'Done' }).click();

  await openReview(page);
  await expect(page.getByText('Yours start to count once you have answered')).toBeVisible();
  await expect(page.getByText('answers in Learning Mode, not from points')).toBeVisible();
  const total = photos.length;
  await page.getByRole('button', { name: `Start with ${String(total)} photos` }).click();
  await expect(photo(page)).toHaveAttribute('src', first.imageUrl);
  await expect(page.getByRole('link', { name: 'Original photo' })).toHaveCount(0);
  await page.getByRole('button', { name: 'I can’t tell' }).click();

  // The answer to the next one does not arrive at first.
  await expect(page.getByText(`${String(total - 1)} photos to go`)).toBeVisible();
  await expect(photo(page)).toHaveAttribute('src', second.imageUrl);
  await page.route(`${serviceUrl}/reviews`, (route) => route.abort(), { times: 1 });
  await page.getByRole('group', { name: 'Choices' }).getByRole('button').first().click();
  const rest = page.getByRole('button', { name: 'I don’t know' });
  if (second.traits.length > 0) await rest.click();
  await expect(page.getByRole('alert')).toContainText('This needs a connection');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText(`${String(total - 2)} photos to go`)).toBeVisible();
  await expect(page.getByRole('main')).not.toContainText(/correct|not quite|the answer is/i);

  // The account knows what the player has done.
  await page.reload();
  await openReview(page);
  await page.getByRole('button', { name: `Start with ${String(total - 2)} photos` }).click();
  await expect(photo(page)).toHaveAttribute('src', photos[2]?.imageUrl ?? '');
});

test('says when every photo has a name', async ({ context, openDevice }) => {
  const { page } = await openDevice(context);
  await createAccount(page);
  await page.getByRole('button', { name: 'Done' }).click();
  const list = await page.request.get(reviewFile);
  const photos = uncertainPhotosSchema.parse(await list.json());
  await page.route(`${serviceUrl}/reviews`, (route) =>
    route.fulfill({ json: { photos: photos.map(({ id }) => id) } }),
  );
  await openReview(page);
  await expect(page.getByText('You have named every photo')).toBeVisible();
});
