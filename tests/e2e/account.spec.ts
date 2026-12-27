import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { serviceUrl } from '../../src/account/service';
import { photoSite } from '../../src/packs/site-packs';
import { loadAnswers, photoStandIn, playPerfectRound, startAs } from './play';

const localService = 'http://localhost:8787';

/** Opens the app on a new device. Returns the requests that it sends to the results service. */
async function useDevice(context: BrowserContext): Promise<{ page: Page; sent: string[] }> {
  const page = await context.newPage();
  const sent: string[] = [];
  await page.route(`${photoSite}**`, (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: photoStandIn }),
  );
  await page.route(`${serviceUrl}/**`, async (route) => {
    const request = route.request();
    const path = request.url().slice(serviceUrl.length);
    sent.push(`${request.method()} ${path}`);
    await route.fulfill({ response: await route.fetch({ url: localService + path }) });
  });
  // Stands in for the fingerprint sensor of a phone.
  const browser = await context.newCDPSession(page);
  await browser.send('WebAuthn.enable');
  await browser.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  await page.goto('./');
  return { page, sent };
}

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

/** Creates an account. Returns its recovery code. */
async function createAccount(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'Account', exact: true }).click();
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByRole('button', { name: 'I agree, create my account' }).click();
  const panel = page.getByRole('region', { name: 'Your recovery code' });
  const code = await panel.getByText(/^[2-9A-Z]{4}(-[2-9A-Z]{4}){4}$/).innerText();
  await page.getByRole('button', { name: 'I saved it' }).click();
  return code;
}

const allSaved = 'All of your progress is saved to your account.';

test('a player agrees, saves their answers, and finds them on another device', async ({
  browser,
  context,
}) => {
  const { page, sent } = await useDevice(context);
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
  const other = await useDevice(otherContext);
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
}) => {
  const { page } = await useDevice(context);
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

test('a player deletes their account and keeps playing', async ({ context }) => {
  const { page, sent } = await useDevice(context);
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
