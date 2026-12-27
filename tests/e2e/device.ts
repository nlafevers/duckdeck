import { type BrowserContext, type Page } from '@playwright/test';
import { serviceUrl } from '../../src/account/service';
import { photoSite } from '../../src/packs/site-packs';
import { photoStandIn } from './play';

const localService = 'http://localhost:8787';

/** Opens the app on a new device. Returns the requests that it sends to the results service. */
export async function useDevice(context: BrowserContext): Promise<{ page: Page; sent: string[] }> {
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

/** Creates an account. Returns its recovery code. */
export async function createAccount(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'Account', exact: true }).click();
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByRole('button', { name: 'I agree, create my account' }).click();
  const panel = page.getByRole('region', { name: 'Your recovery code' });
  const code = await panel.getByText(/^[2-9A-Z]{4}(-[2-9A-Z]{4}){4}$/).innerText();
  await page.getByRole('button', { name: 'I saved it' }).click();
  return code;
}
