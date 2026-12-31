import { expect, test, type Page } from '@playwright/test';
import { photoSite, sitePackIds } from '../../src/packs/site-packs';
import { loadAnswers, photoStandIn, rightAnswer, type Answer } from './play';

test.beforeEach(async ({ page }) => {
  await page.route(`${photoSite}**`, (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: photoStandIn }),
  );
});

/** The answers for every pack, because a hunt draws from all of them. */
async function loadAllAnswers(page: Page): Promise<Map<string, Answer>> {
  const packs = await Promise.all(sitePackIds.map((id) => loadAnswers(page, id)));
  return new Map(packs.flatMap((answers) => [...answers]));
}

/** Confirms the stored limits of Maine on the way to the setup of a hunt. */
async function openHunt(page: Page): Promise<void> {
  await page.goto('./');
  await page.getByRole('button', { name: 'Hunt Challenge Mode' }).click();
  await expect(page.getByRole('button', { name: 'Start hunting' })).toBeDisabled();
  await page.getByRole('button', { name: 'Set the bag limits' }).click();
  await page.getByRole('combobox', { name: 'State' }).selectOption('Maine');
  await page.getByRole('button', { name: 'Confirm these limits' }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('note')).toContainText('For training only.');
}

const duckGroups = ['whistling-duck', 'dabbler', 'diver', 'sea-duck', 'stiff-tail'];
const closedInMaine = ['barrows-goldeneye', 'harlequin-duck'];

function isDuck({ taxon }: Answer): boolean {
  return duckGroups.includes(taxon.group);
}

/** Ducks that share a limit in Maine, which one of each kind could go over. */
const sharedLimits = [
  ['greater-scaup', 'lesser-scaup'],
  ['common-eider', 'king-eider'],
];

function sharesLimit(a: Answer, b: Answer): boolean {
  return (
    a.taxon.id === b.taxon.id ||
    sharedLimits.some((ids) => ids.includes(a.taxon.id) && ids.includes(b.taxon.id))
  );
}

/** Decides on the bird on screen, and moves on. */
async function decide(page: Page, action: 'Fire' | 'Hold', verdict: string | RegExp) {
  const button = page.getByRole('button', { name: action });
  await expect(button).toBeInViewport({ ratio: 1 });
  await button.click();
  await expect(page.getByRole('status')).toContainText(verdict);
  const next = page.getByRole('button', { name: /Next bird|See results/ });
  await expect(next).toBeInViewport({ ratio: 1 });
  await next.click();
}

test('a player fills a bag of ducks in Maine', async ({ page }) => {
  await openHunt(page);
  const answers = await loadAllAnswers(page);
  await expect(page.getByRole('status')).toContainText('A full bag is 6 birds.');
  await page.getByRole('button', { name: 'Start hunting' }).click();

  // One duck for each shared limit, and at most three sea ducks, is within every limit of Maine.
  const bag: Answer[] = [];
  while (bag.length < 6) {
    await expect(page.getByText(`In the bag: ${String(bag.length)} of 6`)).toBeVisible();
    const bird = await rightAnswer(page, answers);
    const { taxon } = bird;
    const isSafe =
      isDuck(bird) &&
      !closedInMaine.includes(taxon.id) &&
      !bag.some((other) => sharesLimit(other, bird)) &&
      (taxon.group !== 'sea-duck' ||
        bag.filter((other) => other.taxon.group === 'sea-duck').length < 3);
    if (isSafe) {
      bag.push(bird);
      await decide(page, 'Fire', 'Good shot!');
    } else {
      await decide(page, 'Hold', /Right to hold|let a legal bird go|It was legal/);
    }
  }

  await expect(page.getByRole('heading', { name: 'Full bag!' })).toBeVisible();
  await expect(page.getByText('Your bag: 6 of 6')).toBeVisible();
  await expect(page.getByText('No bad shots')).toBeVisible();
  await expect(page.getByText('Badge earned: Clean bag, Atlantic Flyway')).toBeVisible();

  // The hunt is still there after a restart.
  await page.reload();
  await expect(page.getByRole('button', { name: 'Hunt Challenge Mode' })).toContainText(
    /\d points/,
  );
});

test('a bad shot in a strict hunt ends it with a score below zero', async ({ page }) => {
  await openHunt(page);
  const answers = await loadAllAnswers(page);
  await page.getByRole('checkbox', { name: /Strict hunt/ }).check();
  await page.getByRole('radio', { name: 'Choose its name among look-alikes' }).check();
  await page.getByRole('button', { name: 'Start hunting' }).click();

  let bird = await rightAnswer(page, answers);
  while (isDuck(bird) && !closedInMaine.includes(bird.taxon.id)) {
    await decide(page, 'Hold', /let a legal bird go|It was legal/);
    bird = await rightAnswer(page, answers);
  }
  await page.getByRole('button', { name: 'Fire' }).click();
  await expect(page.getByRole('heading', { name: 'What did you shoot?' })).toBeVisible();
  await page.getByRole('button', { name: bird.name, exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Bad shot.');
  await page.getByRole('button', { name: 'See results' }).click();
  await expect(page.getByText('It was a strict hunt, so the bad shot ended it.')).toBeVisible();
  await expect(page.getByText(/^-\d.* points$/)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Species to review' })).toContainText(bird.name);

  await page.reload();
  await expect(page.getByRole('button', { name: 'Hunt Challenge Mode' })).toContainText(
    /-\d.* points/,
  );
});
