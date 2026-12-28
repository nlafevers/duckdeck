import { expect, type Page } from '@playwright/test';
import { createAccount, test } from './device';
import { answerCorrectly, loadAnswers, rightAnswer, type Answer } from './play';

/** Every bird that the daily challenge can ask about. */
async function loadAllAnswers(page: Page): Promise<Map<string, Answer>> {
  const packs = await Promise.all(
    ['ducks-and-coots', 'geese-and-brant'].map((pack) => loadAnswers(page, pack)),
  );
  return new Map(packs.flatMap((answers) => [...answers]));
}

/** Plays the challenge of the day. Returns the photos that it showed. */
async function playDaily(page: Page, right: number): Promise<string[]> {
  const answers = await loadAllAnswers(page);
  const photos: string[] = [];
  await page.getByRole('button', { name: 'Start the challenge' }).click();
  for (let card = 1; card <= 10; card++) {
    await expect(page.getByText(`Card ${String(card)} of 10`)).toBeVisible();
    const answer = await rightAnswer(page, answers);
    const photo = page.getByRole('img', { name: 'The bird to identify' });
    photos.push((await photo.getAttribute('src')) ?? '');
    if (card <= right) await answerCorrectly(page, answer);
    else await page.getByRole('button', { name: 'I don’t know' }).click();
    await page.getByRole('button', { name: /Next card|See results/ }).click();
  }
  await expect(page.getByRole('region', { name: 'Your result' })).toContainText(
    `${String(right)} of 10 correct`,
  );
  return photos;
}

async function openDaily(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Daily Challenge' }).click();
}

/** Returns the made-up name of the player. */
async function joinBoard(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'Join the leaderboard' }).click();
  const name = page.getByRole('radio').first();
  await name.check();
  const label = await page
    .getByRole('group', { name: 'Choose a name' })
    .locator('label')
    .first()
    .innerText();
  await page.getByRole('button', { name: 'Join the leaderboard' }).click();
  await expect(page.getByText(`You are ${label}.`)).toBeVisible();
  return label;
}

test('two players get the same daily challenge, and meet on the leaderboard', async ({
  browser,
  context,
  openDevice,
}) => {
  // The first player joins before playing.
  const { page } = await openDevice(context);
  await createAccount(page);
  await page.getByRole('button', { name: 'Done' }).click();
  await openDaily(page);
  const name = await joinBoard(page);
  const photos = await playDaily(page, 10);
  const week = page.getByRole('table', { name: /This week/ });
  await expect(week.getByRole('row', { name: `${name} (you)` })).toBeVisible();

  // The second one plays first, and gets an account later.
  const otherContext = await browser.newContext();
  const { page: other, sent } = await openDevice(otherContext);
  await openDaily(other);
  expect(await playDaily(other, 8)).toEqual(photos);
  expect(sent.every((request) => request.startsWith('GET /daily'))).toBe(true);
  await other.getByRole('button', { name: 'Home' }).click();
  await createAccount(other);
  await other.getByRole('button', { name: 'Done' }).click();
  await openDaily(other);
  await expect(other.getByRole('button', { name: 'Start the challenge' })).toHaveCount(0);
  const otherName = await joinBoard(other);
  for (const title of [/This week/, /This month/]) {
    const ranking = other.getByRole('table', { name: title });
    await expect(ranking.getByRole('row', { name: `${otherName} (you)` })).toBeVisible();
    await expect(ranking.getByRole('row', { name })).toBeVisible();
  }

  // Leaving takes the player off the list for everyone.
  await page.getByRole('button', { name: 'Leave the leaderboard' }).click();
  await page.getByRole('button', { name: 'Leave and delete' }).click();
  await expect(page.getByRole('button', { name: 'Join the leaderboard' })).toBeVisible();
  await expect(week.getByRole('row', { name })).toHaveCount(0);
  await otherContext.close();
});
