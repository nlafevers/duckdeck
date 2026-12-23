import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { mergeAnswerFiles, readAnswerFile } from '../../src/game/answer-file';
import { createTesterCode } from '../../src/game/tester-code';
import { photoSite } from '../../src/packs/site-packs';
import { loadAnswers, photoStandIn, playPerfectRound, startAs } from './play';

test('a beta tester plays a round and saves an answer file', async ({ page }) => {
  await page.route(`${photoSite}**`, (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: photoStandIn }),
  );
  // Where there is no share menu, the browser saves the file.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => false });
  });
  await page.goto('./');
  await startAs(page, 'new to ducks');
  await playPerfectRound(page, await loadAnswers(page));
  await page.getByRole('button', { name: 'Home' }).click();

  const code = createTesterCode();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'I’m a beta tester' }).click();
  await page.getByRole('textbox', { name: 'Tester code' }).fill(code);
  await page.getByRole('button', { name: 'Use this code' }).click();
  const saving = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Share 10 answers' }).click();
  const download = await saving;
  expect(download.suggestedFilename()).toBe(`duckdeck-answers-${code}.txt`);
  await expect(page.getByText(/^The file is saved/)).toBeVisible();

  const file = readAnswerFile(await readFile(await download.path(), 'utf8'));
  const [tester] = mergeAnswerFiles([file], new Map());
  expect(tester).toMatchObject({ player: code, level: 'beginner' });
  expect(tester?.answers.flatMap(({ parts }) => parts).every(({ right }) => right)).toBe(true);
});
