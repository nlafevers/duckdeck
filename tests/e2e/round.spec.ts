import { expect, test, type Page } from '@playwright/test';
import { packManifestSchema } from '../../src/content/schema';
import type { SpeciesWay } from '../../src/engine/difficulty';
import { scoreAnswer } from '../../src/engine/points';
import { photoSite } from '../../src/packs/site-packs';
import {
  answerCorrectly,
  loadAnswers,
  photoStandIn,
  playPerfectRound,
  rightAnswer,
  startAs,
} from './play';

test.beforeEach(async ({ page }) => {
  await page.route(`${photoSite}**`, (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: photoStandIn }),
  );
  await page.goto('./');
});

/** What the browser tests need to know about a saved answer. */
interface SavedAnswer {
  card: string;
  taxon: string;
  mode: string;
  photoLimitMs: number | null;
  parts: { way: SpeciesWay; choices: string[]; given: string | null; points: number }[];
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
  const response = await page.request.get('packs/ducks-and-coots.json');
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
    await expect(page.getByText(/^Photo: .*(CC BY|CC0|[Pp]ublic domain)/)).toBeVisible();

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

  const response = await page.request.get('packs/ducks-and-coots.json');
  const manifest = packManifestSchema.parse(await response.json());
  const [saved] = await readAttempts(page);
  const [part] = saved?.parts ?? [];
  const card = manifest.cards.find(({ id }) => id === saved?.card);
  const photo = manifest.photos.find(({ id }) => id === card?.photo);
  const taxon = manifest.taxa.find(({ id }) => id === photo?.taxon);
  if (!part || !card || !photo || !taxon) throw new Error('The answer was not saved');
  expect(part.given).toBeNull();
  // A new player nearly always gets three or four choices, whichever brings the card closer to the
  // target.
  expect(part.choices.length).toBeGreaterThan(2);
  const points = scoreAnswer({ ...card, taxon, tags: photo.tags }, [
    {
      asked: { subject: 'species', way: part.way },
      choiceCount: part.choices.length,
      outcome: 'unknown',
    },
  ]);
  expect(points).toBeGreaterThan(0);
  await expect(status).toContainText(`+${points.toFixed(1)} points`);
  expect(part.points).toBeCloseTo(points, 1);
});

test('points and known birds are kept after a reload', async ({ page }) => {
  const answers = await loadAnswers(page);
  await startAs(page, 'new to ducks');
  // A beginner rarely has to type in the first round.
  expect(await playPerfectRound(page, answers)).toBeLessThan(3);
  const points = await page.getByText(/^\+[\d.]+ points$/).textContent();

  await page.getByRole('button', { name: 'Home' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Learning Mode' })).toContainText(
    (points ?? '').slice(1),
  );
  await expect(page.getByText('1-day streak')).toBeVisible();
  await expect(page.getByText(/^Sharp \(you know them now\): /)).toBeVisible();
  await page.getByRole('button', { name: 'Field journal' }).click();
  await expect(page.getByText('0 of 87 species mastered')).toBeVisible();
});

test('a player who says they know ducks well types many names', async ({ page }) => {
  const answers = await loadAnswers(page);
  await startAs(page, 'know them well');
  // Usually about seven, but photos that are hard already come with choices. In 400 simulated first
  // rounds, it was never fewer than three. Beginners type none.
  expect(await playPerfectRound(page, answers)).toBeGreaterThan(2);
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
  expect(await playPerfectRound(page, answers)).toBeGreaterThan(3);
  await expect(page.getByText(/You have outgrown Learning Mode/)).toBeVisible();
});

test('a Scaup challenge with a flush draws only scaup and similar birds, and has points of its own', async ({
  page,
}) => {
  // Both scaup, and the birds they are mistaken for.
  const scaup = ['Greater Scaup', 'Lesser Scaup', 'Redhead', 'Ring-necked Duck', 'Tufted Duck'];
  const answers = await loadAnswers(page);
  await page.getByRole('button', { name: 'ID Challenge Mode' }).click();
  await page.getByRole('radio', { name: 'Scaup' }).check();
  await page.getByRole('radio', { name: 'The species, and drake or hen' }).check();
  await page.getByLabel('To see the photo').selectOption('2 seconds');
  const start = page.getByRole('button', { name: 'Start challenge' });
  await expect(start).toBeInViewport({ ratio: 1 });
  await start.click();

  for (let card = 1; card <= 10; card++) {
    await expect(page.getByText(`Card ${String(card)} of 10`)).toBeVisible();
    const right = await rightAnswer(page, answers);
    const choices = page.getByRole('group', { name: 'Choices' }).getByRole('button');
    await expect(choices).toHaveText(scaup);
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
  const ids = scaup.map((name) => name.toLowerCase().replace(' ', '-'));
  for (const { taxon } of saved) expect(ids).toContain(taxon);
  for (const { mode, photoLimitMs } of saved) {
    expect([mode, photoLimitMs]).toEqual(['id-challenge', 2000]);
  }

  await page.getByRole('button', { name: 'Home' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'ID Challenge Mode' })).toContainText(points);
  await expect(page.getByRole('button', { name: 'Learning Mode' })).not.toContainText('points');
});

test('a player turns on the geese, and a question asks about the kind of goose', async ({
  page,
}) => {
  const answers = await loadAnswers(page, 'geese-and-brant');
  await expect(page.getByText('Ducks & Coots · All flyways')).toBeVisible();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('checkbox', { name: 'Geese & Brant' }).check();
  await page.getByRole('checkbox', { name: 'Ducks & Coots' }).uncheck();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText('Geese & Brant · All flyways')).toBeVisible();

  await page.getByRole('button', { name: 'ID Challenge Mode' }).click();
  await page.getByRole('radio', { name: 'Canada and Cackling Geese' }).check();
  await page.getByRole('radio', { name: /^Everything/ }).check();
  await page.getByRole('button', { name: 'Start challenge' }).click();

  let kinds = 0;
  for (let card = 1; card <= 10; card++) {
    await expect(page.getByText(`Card ${String(card)} of 10`)).toBeVisible();
    const right = await rightAnswer(page, answers);
    await answerCorrectly(page, right);
    const status = page.getByRole('status');
    await expect(status).toContainText(`Correct! The answer is ${right.name}`);
    if (right.traits.form !== undefined) kinds += 1;
    await page.getByRole('button', { name: /Next card|See results/ }).click();
  }
  expect(kinds).toBeGreaterThan(0);
  await expect(page.getByRole('heading', { name: 'Challenge complete' })).toBeVisible();
});

for (const { pack, id, group, birds } of [
  {
    pack: 'Swans & Cranes',
    id: 'swans-and-cranes',
    group: 'Swans',
    birds: ['Tundra Swan', 'Trumpeter Swan', 'Mute Swan'],
  },
  {
    pack: 'Marsh Birds',
    id: 'marsh-birds',
    group: 'Large Rails',
    birds: ['King Rail', 'Clapper Rail', "Ridgway's Rail"],
  },
  {
    pack: 'Loons, Grebes & Cormorants',
    id: 'loons-grebes-and-cormorants',
    group: 'Loons',
    birds: ['Common Loon', 'Red-throated Loon', 'Pacific Loon', 'Yellow-billed Loon'],
  },
]) {
  test(`a player turns on ${pack} and practices birds that look alike`, async ({ page }) => {
    const answers = await loadAnswers(page, id);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('checkbox', { name: pack }).check();
    await page.getByRole('checkbox', { name: 'Ducks & Coots' }).uncheck();
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByText(`${pack} · All flyways`)).toBeVisible();

    await page.getByRole('button', { name: 'ID Challenge Mode' }).click();
    await page.getByRole('radio', { name: group, exact: true }).check();
    await page.getByRole('button', { name: 'Start challenge' }).click();
    for (let card = 1; card <= 10; card++) {
      await expect(page.getByText(`Card ${String(card)} of 10`)).toBeVisible();
      const right = await rightAnswer(page, answers);
      const choices = page.getByRole('group', { name: 'Choices' });
      for (const name of birds) {
        await expect(choices.getByRole('button', { name, exact: true })).toBeVisible();
      }
      await answerCorrectly(page, right);
      await expect(page.getByRole('status')).toContainText(`Correct! The answer is ${right.name}`);
      await page.getByRole('button', { name: /Next card|See results/ }).click();
    }
    await expect(page.getByRole('heading', { name: 'Challenge complete' })).toBeVisible();
  });
}
