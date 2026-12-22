import { expect, test, type Page } from '@playwright/test';
import { packManifestSchema } from '../../src/content/schema';

/** Stands in for every photo, so the tests do not depend on iNaturalist's servers. */
const photoStandIn = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="768">
  <rect width="1024" height="768" fill="#9bb"/><circle cx="512" cy="384" r="150" fill="#543"/>
</svg>`;

test.beforeEach(async ({ page }) => {
  await page.route('https://inaturalist-open-data.s3.amazonaws.com/**', (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: photoStandIn }),
  );
  await page.goto('./');
});

/** The answer to each photo in the pack that the site serves, by image URL. */
async function loadAnswers(page: Page): Promise<Map<string, string>> {
  const response = await page.request.get('packs/development.json');
  const { photos, taxa } = packManifestSchema.parse(await response.json());
  const names = new Map(taxa.map(({ id, commonName }) => [id, commonName]));
  return new Map(photos.map(({ imageUrl, taxon }) => [imageUrl, names.get(taxon) ?? '']));
}

function countAttempts(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const opening = indexedDB.open('duckdeck');
        opening.onerror = () => {
          reject(new Error('The database could not be opened'));
        };
        opening.onsuccess = () => {
          const count = opening.result.transaction('attempts').objectStore('attempts').count();
          count.onsuccess = () => {
            opening.result.close();
            resolve(count.result);
          };
        };
      }),
  );
}

/**
 * Saves right answers to typed questions about every card in the pack, as an expert would give.
 * Reload to see the result.
 */
async function becomeExpert(page: Page): Promise<void> {
  const response = await page.request.get('packs/development.json');
  const { cards, photos } = packManifestSchema.parse(await response.json());
  const taxa = new Map(photos.map(({ id, taxon }) => [id, taxon]));
  const attempts = cards.map(({ id, photo }) => ({
    formatVersion: 2,
    id: crypto.randomUUID(),
    round: crypto.randomUUID(),
    mode: 'standard',
    level: 5,
    pack: 'development',
    packVersion: '0.1.0',
    card: id,
    taxon: taxa.get(photo),
    format: 'typed',
    choices: [],
    timeLimitMs: 30_000,
    answer: taxa.get(photo),
    correct: true,
    answeredAt: new Date().toISOString(),
    responseMs: 1000,
  }));
  await page.evaluate(
    (saved) =>
      new Promise<void>((resolve, reject) => {
        const opening = indexedDB.open('duckdeck');
        opening.onsuccess = () => {
          const saving = opening.result.transaction('attempts', 'readwrite');
          for (const attempt of saved) saving.objectStore('attempts').add(attempt);
          saving.oncomplete = () => {
            opening.result.close();
            resolve();
          };
          saving.onerror = () => {
            reject(new Error('The answers could not be saved'));
          };
        };
      }),
    attempts,
  );
}

/** The right answer to the card on screen, once its photo shows. */
async function rightAnswer(page: Page, answers: Map<string, string>): Promise<string> {
  const photo = page.getByRole('img', { name: 'The bird to identify' });
  await expect(photo).toBeVisible();
  return answers.get((await photo.getAttribute('src')) ?? '') ?? '';
}

test('home screen shows the DuckDeck name and a start button', async ({ page }) => {
  await expect(page).toHaveTitle('DuckDeck');
  await expect(page.getByRole('heading', { level: 1, name: 'DuckDeck' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start round' })).toBeEnabled();
});

test('a player plays a full round, and every answer is saved', async ({ page }) => {
  const answers = await loadAnswers(page);
  await page.getByRole('button', { name: 'Start round' }).click();

  for (let card = 1; card <= 10; card++) {
    await expect(page.getByText(`Card ${String(card)} of 10`)).toBeVisible();
    const photo = page.getByRole('img', { name: 'The bird to identify' });
    await expect(photo).toBeVisible();
    await expect(page.getByText(/^Photo: .*(CC BY|CC0)/)).toBeVisible();

    // Miss every fifth card.
    const right = answers.get((await photo.getAttribute('src')) ?? '') ?? '';
    const choices = page.getByRole('group', { name: 'Choices' }).getByRole('button');
    await expect(choices).toHaveCount(4);
    if (card % 5 === 0) {
      await choices.filter({ hasNotText: right }).first().click();
      await expect(page.getByRole('status')).toContainText(`Not quite. The answer is ${right}.`);
    } else {
      await choices.filter({ hasText: right }).click();
      await expect(page.getByRole('status')).toContainText(`Correct! The answer is ${right}.`);
    }

    // The way forward is on screen without scrolling.
    const next = page.getByRole('button', { name: card === 10 ? 'See results' : 'Next card' });
    await expect(next).toBeInViewport({ ratio: 1 });
    await next.click();
  }

  await expect(page.getByRole('heading', { name: 'Round complete' })).toBeVisible();
  await expect(page.getByText('8 of 10 correct')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Species to review' })).toBeVisible();
  expect(await countAttempts(page)).toBe(10);
});

test('flyway choices are kept after a reload, and the last one stays on', async ({ page }) => {
  await page.getByRole('button', { name: 'Settings' }).click();
  for (const flyway of ['Atlantic', 'Mississippi', 'Central']) {
    await page.getByRole('checkbox', { name: `${flyway} Flyway` }).uncheck();
  }
  await expect(page.getByRole('checkbox', { name: 'Pacific Flyway' })).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Add look-alikes from other flyways' }).check();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText('Pacific Flyway')).toBeVisible();

  await page.reload();
  await expect(page.getByText('Pacific Flyway')).toBeVisible();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('checkbox', { name: 'Pacific Flyway' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Atlantic Flyway' })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: /look-alikes/ })).toBeChecked();
});

test('a player unlocks Level 2 by playing well', async ({ page }) => {
  const answers = await loadAnswers(page);
  await expect(page.getByRole('combobox', { name: 'Level' })).toHaveValue('1');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('radio', { name: '20' }).check();
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Start round' }).click();

  for (let card = 1; card <= 20; card++) {
    await expect(page.getByText(`Card ${String(card)} of 20`)).toBeVisible();
    const right = await rightAnswer(page, answers);
    await page.getByRole('button', { name: right, exact: true }).click();
    await page.getByRole('button', { name: card === 20 ? 'See results' : 'Next card' }).click();
  }

  await expect(page.getByText('Level 2 unlocked: Hens & drakes')).toBeVisible();
  await expect(page.getByText('+200 XP')).toBeVisible();
  await page.getByRole('button', { name: 'Home' }).click();
  await expect(page.getByRole('combobox', { name: 'Level' })).toHaveValue('2');

  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Level' })).toHaveValue('2');
  await page.getByRole('button', { name: 'Field journal' }).click();
  await expect(page.getByText('0 of 10 species mastered')).toBeVisible();
});

test('a player types the names of birds at Level 5', async ({ page }) => {
  const answers = await loadAnswers(page);
  await expect(page.getByRole('button', { name: 'Start round' })).toBeEnabled();
  await becomeExpert(page);
  await page.reload();
  await page.getByRole('button', { name: 'Start round' }).click();

  // Rounds mix ways of answering, so answer cards until one asks for the name.
  const choices = page.getByRole('group', { name: 'Choices' });
  let right = await rightAnswer(page, answers);
  while (await choices.isVisible()) {
    await choices.getByRole('button', { name: right, exact: true }).click();
    await page.getByRole('button', { name: 'Next card' }).click();
    right = await rightAnswer(page, answers);
  }
  const box = page.getByRole('textbox', { name: 'Species name' });
  await box.fill(right.slice(0, 5));
  const suggestion = page.getByRole('button', { name: right, exact: true });
  await expect(suggestion).toBeInViewport({ ratio: 1 });
  await expect(box).toBeInViewport({ ratio: 1 });
  await suggestion.click();
  await expect(page.getByRole('status')).toContainText(`Correct! The answer is ${right}.`);
  await expect(page.getByRole('button', { name: /Next card|See results/ })).toBeInViewport({
    ratio: 1,
  });
});
