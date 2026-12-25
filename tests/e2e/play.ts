import { expect, type Page } from '@playwright/test';
import { describeTrait } from '../../src/components/trait-texts';
import { packManifestSchema, type Taxon } from '../../src/content/schema';
import { readTraits, traits, type Traits } from '../../src/content/traits';

/** Stands in for every photo, so the tests do not depend on the photo site. */
export const photoStandIn = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="768">
  <rect width="1024" height="768" fill="#9bb"/><circle cx="512" cy="384" r="150" fill="#543"/>
</svg>`;

export interface Answer {
  name: string;
  taxon: Taxon;
  traits: Traits;
}

/** The answer to each photo in a pack that the site serves, by image URL. */
export async function loadAnswers(
  page: Page,
  pack = 'ducks-and-coots',
): Promise<Map<string, Answer>> {
  const response = await page.request.get(`packs/${pack}.json`);
  const { photos, taxa } = packManifestSchema.parse(await response.json());
  const byId = new Map(taxa.map((taxon) => [taxon.id, taxon]));
  return new Map(
    photos.flatMap(({ imageUrl, taxon: id, tags }) => {
      const taxon = byId.get(id);
      if (!taxon) return [];
      return [[imageUrl, { name: taxon.commonName, taxon, traits: readTraits(tags, taxon) }]];
    }),
  );
}

/** The right answer to the card on screen, once its photo shows. */
export async function rightAnswer(page: Page, answers: Map<string, Answer>): Promise<Answer> {
  const photo = page.getByRole('img', { name: 'The bird to identify' });
  await expect(photo).toBeVisible();
  const answer = answers.get((await photo.getAttribute('src')) ?? '');
  if (!answer) throw new Error('The photo is not in the pack');
  return answer;
}

/** Answers whatever the card asks about the bird besides its species. */
export async function answerTraits(page: Page, { taxon, traits: right }: Answer): Promise<void> {
  for (const trait of traits) {
    const { question, options } = describeTrait(trait, taxon);
    const row = page.getByRole('group', { name: question });
    if (!(await row.isVisible())) continue;
    const label = options.find(({ value }) => value === right[trait])?.label ?? '';
    const option = row.getByRole('button', { name: label, exact: true });
    await expect(option).toBeInViewport({ ratio: 1 });
    await option.click();
  }
}

/** Names the species, by typing or by picking it, and answers the rest. */
export async function answerCorrectly(page: Page, answer: Answer): Promise<void> {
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
export async function startAs(page: Page, level: 'new to ducks' | 'know them well'): Promise<void> {
  await page.getByRole('button', { name: 'Learning Mode' }).click();
  await expect(page.getByRole('heading', { name: 'How well do you know ducks?' })).toBeVisible();
  await page.getByRole('button', { name: level }).click();
}

/** Plays a round of 10 without a mistake. Returns how many names had to be typed. */
export async function playPerfectRound(page: Page, answers: Map<string, Answer>): Promise<number> {
  let typed = 0;
  for (let card = 1; card <= 10; card++) {
    await expect(page.getByText(`Card ${String(card)} of 10`)).toBeVisible();
    const right = await rightAnswer(page, answers);
    const box = page.getByRole('textbox', { name: 'Species name' });
    if (await box.isVisible()) {
      await expect(box).toBeInViewport({ ratio: 1 });
      typed += 1;
    }
    await answerCorrectly(page, right);
    await expect(page.getByRole('status')).toContainText(`Correct! The answer is ${right.name}`);
    const next = page.getByRole('button', { name: /Next card|See results/ });
    await expect(next).toBeInViewport({ ratio: 1 });
    await next.click();
  }
  return typed;
}
