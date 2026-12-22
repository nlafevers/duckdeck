import { expect, test, type Page } from '@playwright/test';
import { traitTexts } from '../../src/components/trait-texts';
import { packManifestSchema } from '../../src/content/schema';
import { readTraits, traits, type Traits } from '../../src/content/traits';
import { scoreAnswer } from '../../src/engine/points';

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

interface Answer {
  name: string;
  traits: Traits;
}

/** The answer to each photo in the pack that the site serves, by image URL. */
async function loadAnswers(page: Page): Promise<Map<string, Answer>> {
  const response = await page.request.get('packs/development.json');
  const { photos, taxa } = packManifestSchema.parse(await response.json());
  const byId = new Map(taxa.map((taxon) => [taxon.id, taxon]));
  return new Map(
    photos.flatMap(({ imageUrl, taxon: id, tags }) => {
      const taxon = byId.get(id);
      return taxon ? [[imageUrl, { name: taxon.commonName, traits: readTraits(tags, taxon) }]] : [];
    }),
  );
}

/** What the browser tests need to know about a saved answer. */
interface SavedAnswer {
  card: string;
  taxon: string;
  mode: string;
  photoLimitMs: number | null;
  parts: { way: string; choices: string[]; given: string | null; points: number }[];
}

function readAttempts(page: Page): Promise<SavedAnswer[]> {
  return page.evaluate(
    () =>
      new Promise<SavedAnswer[]>((resolve, reject) => {
        const opening = indexedDB.open('duckdeck');
        opening.onerror = () => {
          reject(new Error('The database could not be opened'));
        };
        opening.onsuccess = () => {
          const reading = opening.result.transaction('attempts').objectStore('attempts').getAll();
          reading.onsuccess = () => {
            opening.result.close();
            resolve(reading.result as SavedAnswer[]);
          };
        };
      }),
  );
}

/**
 * Saves right answers to typed questions about every card in the pack, in the format from before
 * DD-1.15. Reload to see the result.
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
    type: 'species',
    difficulty: 1300,
    traits: {},
    answerTraits: {},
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
async function rightAnswer(page: Page, answers: Map<string, Answer>): Promise<Answer> {
  const photo = page.getByRole('img', { name: 'The bird to identify' });
  await expect(photo).toBeVisible();
  const answer = answers.get((await photo.getAttribute('src')) ?? '');
  if (!answer) throw new Error('The photo is not in the pack');
  return answer;
}

/** Answers whatever the card asks about the bird besides its species. */
async function answerTraits(page: Page, { traits: right }: Answer): Promise<void> {
  for (const trait of traits) {
    const { question, options } = traitTexts[trait];
    const row = page.getByRole('group', { name: question });
    if (!(await row.isVisible())) continue;
    const label = options.find(({ value }) => value === right[trait])?.label ?? '';
    const option = row.getByRole('button', { name: label, exact: true });
    await expect(option).toBeInViewport({ ratio: 1 });
    await option.click();
  }
}

/** Names the species, by typing or by picking it, and answers the rest. */
async function answerCorrectly(page: Page, answer: Answer): Promise<void> {
  const box = page.getByRole('textbox', { name: 'Species name' });
  if (await box.isVisible()) {
    await box.fill(answer.name);
    await page.getByRole('button', { name: 'Answer', exact: true }).click();
  } else {
    await page.getByRole('button', { name: answer.name, exact: true }).click();
  }
  await answerTraits(page, answer);
}

/** Starts the first round of a new player. */
async function startAs(page: Page, level: 'new to ducks' | 'know them well'): Promise<void> {
  await page.getByRole('button', { name: 'Learning Mode' }).click();
  await expect(page.getByRole('heading', { name: 'How well do you know ducks?' })).toBeVisible();
  await page.getByRole('button', { name: level }).click();
}

/** Plays a round of 10 without a mistake. Returns how many names had to be typed. */
async function playPerfectRound(page: Page, answers: Map<string, Answer>): Promise<number> {
  let typed = 0;
  for (let card = 1; card <= 10; card++) {
    await expect(page.getByText(`Card ${String(card)} of 10`)).toBeVisible();
    const right = await rightAnswer(page, answers);
    if (await page.getByRole('textbox', { name: 'Species name' }).isVisible()) typed += 1;
    await answerCorrectly(page, right);
    await expect(page.getByRole('status')).toContainText(`Correct! The answer is ${right.name}`);
    const next = page.getByRole('button', { name: /Next card|See results/ });
    await expect(next).toBeInViewport({ ratio: 1 });
    await next.click();
  }
  return typed;
}

test('home screen shows the DuckDeck name and a start button', async ({ page }) => {
  await expect(page).toHaveTitle('DuckDeck');
  await expect(page.getByRole('heading', { level: 1, name: 'DuckDeck' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Learning Mode' })).toBeEnabled();
});

test('a player plays a full round, and every answer is saved', async ({ page }) => {
  const answers = await loadAnswers(page);
  await startAs(page, 'new to ducks');

  for (let card = 1; card <= 10; card++) {
    await expect(page.getByText(`Card ${String(card)} of 10`)).toBeVisible();
    const right = await rightAnswer(page, answers);
    await expect(page.getByText(/^Photo: .*(CC BY|CC0)/)).toBeVisible();

    // Miss every fifth card.
    if (card % 5 === 0) {
      const choices = page.getByRole('group', { name: 'Choices' }).getByRole('button');
      const wrong = choices.filter({ hasNotText: right.name }).first();
      const chosen = (await wrong.textContent()) ?? '';
      await wrong.click();
      await expect(page.getByRole('status')).toContainText(
        `Not quite. The answer is ${right.name}`,
      );
      // Both birds are side by side, each with a photo and what to look for.
      for (const bird of [`The answer: ${right.name}`, `You said: ${chosen}`]) {
        const column = page.getByRole('article', { name: bird });
        await expect(column.getByRole('img')).toBeInViewport();
        await expect(column.getByRole('listitem').first()).toBeInViewport();
      }
    } else {
      await answerCorrectly(page, right);
      await expect(page.getByRole('status')).toContainText(`Correct! The answer is ${right.name}`);
    }

    // The way forward is on screen without scrolling.
    const next = page.getByRole('button', { name: card === 10 ? 'See results' : 'Next card' });
    await expect(next).toBeInViewport({ ratio: 1 });
    await next.click();
  }

  await expect(page.getByRole('heading', { name: 'Round complete' })).toBeVisible();
  await expect(page.getByText('8 of 10 correct')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Species to review' })).toBeVisible();
  expect(await readAttempts(page)).toHaveLength(10);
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

test('"I don\'t know" shows the bird and its name, and earns what a blind guess would', async ({
  page,
}) => {
  const answers = await loadAnswers(page);
  await startAs(page, 'new to ducks');
  const right = await rightAnswer(page, answers);
  const button = page.getByRole('button', { name: 'I don’t know' });
  await expect(button).toBeInViewport({ ratio: 1 });
  await button.click();

  const status = page.getByRole('status');
  await expect(status).toContainText(`Now you know. The answer is ${right.name}.`);
  await expect(page.getByRole('img', { name: right.name })).toBeVisible();

  const response = await page.request.get('packs/development.json');
  const manifest = packManifestSchema.parse(await response.json());
  const [saved] = await readAttempts(page);
  const [part] = saved?.parts ?? [];
  const card = manifest.cards.find(({ id }) => id === saved?.card);
  const photo = manifest.photos.find(({ id }) => id === card?.photo);
  const taxon = manifest.taxa.find(({ id }) => id === photo?.taxon);
  if (!part || !card || !photo || !taxon) throw new Error('The answer was not saved');
  expect(part).toMatchObject({ way: 'unlike', given: null });
  // A new player gets three or four choices, whichever brings the card closer to the target.
  expect([3, 4]).toContain(part.choices.length);
  const points = scoreAnswer({ ...card, taxon, tags: photo.tags }, [
    {
      asked: { subject: 'species', way: 'unlike', time: 'free' },
      choiceCount: part.choices.length,
      outcome: 'unknown',
    },
  ]);
  expect(points).toBeGreaterThan(0.25);
  await expect(status).toContainText(`+${points.toFixed(1)} points`);
  expect(part.points).toBeCloseTo(points, 1);
});

test('points and known birds are kept after a reload', async ({ page }) => {
  const answers = await loadAnswers(page);
  await startAs(page, 'new to ducks');
  // A beginner never has to type in the first round.
  expect(await playPerfectRound(page, answers)).toBe(0);
  const points = await page.getByText(/^\+[\d.]+ points$/).textContent();

  await page.getByRole('button', { name: 'Home' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Learning Mode' })).toContainText(
    (points ?? '').slice(1),
  );
  await expect(page.getByText('1-day streak')).toBeVisible();
  await expect(page.getByText(/^Sharp \(you know them now\): /)).toBeVisible();
  await page.getByRole('button', { name: 'Field journal' }).click();
  await expect(page.getByText('0 of 10 species mastered')).toBeVisible();
});

test('a player who says they know ducks well types most names', async ({ page }) => {
  const answers = await loadAnswers(page);
  await startAs(page, 'know them well');
  const box = page.getByRole('textbox', { name: 'Species name' });
  await expect(box).toBeInViewport({ ratio: 1 });
  expect(await playPerfectRound(page, answers)).toBeGreaterThan(5);
});

test('answers from an earlier version still count', async ({ page }) => {
  const answers = await loadAnswers(page);
  await expect(page.getByRole('button', { name: 'Learning Mode' })).toBeEnabled();
  await becomeExpert(page);
  await page.reload();
  // The app does not ask what the player knows, because their answers show it.
  await page.getByRole('button', { name: 'Learning Mode' }).click();
  await expect(page.getByRole('heading', { name: 'You have outgrown these birds' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'ID Challenge Mode' })).toBeVisible();
  await page.getByRole('button', { name: 'Practice anyway' }).click();
  expect(await playPerfectRound(page, answers)).toBeGreaterThan(5);
  await expect(page.getByText(/You have outgrown Learning Mode/)).toBeVisible();
});

test('a Scaup challenge with a flush draws only scaup, and has points of its own', async ({
  page,
}) => {
  const answers = await loadAnswers(page);
  await page.getByRole('button', { name: 'ID Challenge Mode' }).click();
  await page.getByRole('radio', { name: 'Scaup' }).check();
  await page.getByRole('radio', { name: 'The species, and drake or hen' }).check();
  await page.getByRole('radio', { name: 'Flush' }).check();
  const start = page.getByRole('button', { name: 'Start challenge' });
  await expect(start).toBeInViewport({ ratio: 1 });
  await start.click();

  for (let card = 1; card <= 10; card++) {
    await expect(page.getByText(`Card ${String(card)} of 10`)).toBeVisible();
    const right = await rightAnswer(page, answers);
    const choices = page.getByRole('group', { name: 'Choices' }).getByRole('button');
    await expect(choices).toHaveText(['Greater Scaup', 'Lesser Scaup']);
    if (card === 1) {
      await expect(page.getByText('The bird is gone.')).toBeVisible();
      await expect(page.getByRole('img', { name: 'The bird to identify' })).toBeHidden();
    }
    await answerCorrectly(page, right);
    await expect(page.getByRole('status')).toContainText(`Correct! The answer is ${right.name}`);
    await page.getByRole('button', { name: /Next card|See results/ }).click();
  }
  await expect(page.getByRole('heading', { name: 'Challenge complete' })).toBeVisible();
  const points = ((await page.getByText(/^\+[\d.]+ points$/).textContent()) ?? '').slice(1);

  const saved = await readAttempts(page);
  expect(new Set(saved.map(({ taxon }) => taxon))).toEqual(
    new Set(['greater-scaup', 'lesser-scaup']),
  );
  for (const { mode, photoLimitMs } of saved) {
    expect([mode, photoLimitMs]).toEqual(['id-challenge', 2000]);
  }

  await page.getByRole('button', { name: 'Home' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'ID Challenge Mode' })).toContainText(points);
  await expect(page.getByRole('button', { name: 'Learning Mode' })).not.toContainText('points');
});
