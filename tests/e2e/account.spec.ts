import { expect, type Page } from '@playwright/test';
import { createAccount, test } from './device';
import { fileReport, loadAnswers, playPerfectRound, startAs, watchSurvey } from './play';

/** Plays a round without a mistake. Returns the points that the home screen shows afterward. */
async function play(page: Page): Promise<string> {
  await startAs(page, 'know them well');
  await playPerfectRound(page, await loadAnswers(page));
  await page.getByRole('button', { name: 'Home' }).click();
  return readPoints(page);
}

async function readPoints(page: Page): Promise<string> {
  const mode = page.getByRole('button', { name: 'Learning Mode' });
  await expect(mode).toContainText(/\d points/);
  return /[\d.,]+ points/.exec(await mode.innerText())?.[0] ?? '';
}

const allSaved = 'All of your progress is saved to your account.';

test('a player agrees, saves their answers, and finds them on another device', async ({
  browser,
  context,
  openDevice,
}) => {
  const { page, sent } = await openDevice(context);
  const points = await play(page);
  await page.getByRole('button', { name: 'Account', exact: true }).click();
  await page.getByRole('button', { name: 'Create an account' }).click();
  await expect(page.getByRole('region', { name: 'Before you create an account' })).toContainText(
    'also those that are already on this device',
  );
  // Nothing has been sent, not even a question whether the service is there.
  expect(sent).toEqual([]);

  await page.getByRole('button', { name: 'No, thanks' }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  const code = await createAccount(page);
  await expect(page.getByText(allSaved)).toBeVisible();
  expect(sent).toContainEqual(expect.stringMatching(/^POST \/records/));

  const otherContext = await browser.newContext();
  const other = await openDevice(otherContext);
  await other.page.getByRole('button', { name: 'Account', exact: true }).click();
  await other.page.getByRole('button', { name: 'Use a recovery code' }).click();
  await other.page.getByRole('textbox', { name: 'Recovery code' }).fill(code.toLowerCase());
  await other.page.getByRole('button', { name: 'Sign in' }).click();
  await expect(other.page.getByText(allSaved)).toBeVisible();
  await other.page.getByRole('button', { name: 'Done' }).click();
  expect(await readPoints(other.page)).toBe(points);
  // It has nothing of its own to send.
  expect(other.sent).not.toContainEqual(expect.stringMatching(/^POST \/records/));
  await otherContext.close();
});

test('a player deletes their progress from a device, and gets it back with a passkey', async ({
  context,
  openDevice,
}) => {
  const { page } = await openDevice(context);
  const points = await play(page);
  await createAccount(page);
  await expect(page.getByText(allSaved)).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('button', { name: 'Sign out and delete it from this device' }).click();
  await expect(page.getByText('You are signed out, and your progress is deleted')).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: 'Learning Mode' })).not.toContainText('points');

  await page.getByRole('button', { name: 'Account', exact: true }).click();
  await page.getByRole('button', { name: 'Sign in with a passkey' }).click();
  await expect(page.getByText(allSaved)).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
  expect(await readPoints(page)).toBe(points);
});

test('a player deletes their account and keeps playing', async ({ context, openDevice }) => {
  const { page, sent } = await openDevice(context);
  await createAccount(page);
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await expect(page.getByText('Your account is deleted.')).toBeVisible();
  await page.getByRole('button', { name: 'Sign in with a passkey' }).click();
  await expect(page.getByRole('alert')).toContainText('No account fits.');

  await page.getByRole('button', { name: 'Done' }).click();
  sent.length = 0;
  await play(page);
  expect(sent).toEqual([]);
});

test('a badge for a survey shows on another device with the same account', async ({
  browser,
  context,
  openDevice,
}) => {
  const { page } = await openDevice(context);
  await page.getByRole('button', { name: 'Survey Challenge Mode' }).click();
  await page.getByRole('radio', { name: '5', exact: true }).check();
  await page.getByRole('checkbox', { name: /Count drakes and hens apart/ }).check();
  await page.getByRole('button', { name: 'Start the survey' }).click();
  await fileReport(page, await watchSurvey(page, 5));
  await expect(page.getByText('Badge earned: Perfect report, 5 photos')).toBeVisible();
  await page.getByRole('button', { name: 'Home' }).click();
  const code = await createAccount(page);
  await expect(page.getByText(allSaved)).toBeVisible();

  const otherContext = await browser.newContext();
  const { page: other } = await openDevice(otherContext);
  await other.getByRole('button', { name: 'Field journal' }).click();
  const surveys = other.getByRole('region', { name: 'Survey Challenge Mode' });
  await expect(surveys).toContainText('Perfect report, 5 photos: not yet');
  await other.getByRole('button', { name: 'Done' }).click();
  await other.getByRole('button', { name: 'Account', exact: true }).click();
  await other.getByRole('button', { name: 'Use a recovery code' }).click();
  await other.getByRole('textbox', { name: 'Recovery code' }).fill(code);
  await other.getByRole('button', { name: 'Sign in' }).click();
  await expect(other.getByText(allSaved)).toBeVisible();
  await other.getByRole('button', { name: 'Done' }).click();
  await other.getByRole('button', { name: 'Field journal' }).click();
  await expect(surveys).toContainText('Perfect report, 5 photos: badge earned');
  await otherContext.close();
});
