import { expect, type Page } from '@playwright/test';
import { describeTrait } from '../../src/components/trait-texts';
import { packManifestSchema, type Taxon } from '../../src/content/schema';
import { readTraits, sexesLookAlike, traits, type Traits } from '../../src/content/traits';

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

/** What a surveyor would write down about a photo, such as { Drakes: 2, Hens: 1 }. */
interface Sighting {
  name: string;
  counts: Record<string, number>;
}

/** The birds in each photo of the core pack, by image URL. */
async function loadSightings(page: Page): Promise<Map<string, Sighting>> {
  const response = await page.request.get('packs/ducks-and-coots.json');
  const { photos, cards, taxa } = packManifestSchema.parse(await response.json());
  const byId = new Map(taxa.map((taxon) => [taxon.id, taxon]));
  return new Map(
    cards.flatMap(({ photo: id, birds, drakes }) => {
      const photo = photos.find((other) => other.id === id);
      const taxon = byId.get(photo?.taxon ?? '');
      if (!photo || !taxon || birds === undefined) return [];
      const males = drakes ?? (photo.tags.sex === 'male' ? birds : 0);
      const counts: Record<string, number> = sexesLookAlike(taxon)
        ? { Birds: birds }
        : { Drakes: males, Hens: birds - males };
      return [[photo.imageUrl, { name: taxon.commonName, counts }]];
    }),
  );
}

/** Watches the photos, and adds up the birds in them. */
export async function watchSurvey(
  page: Page,
  length: number,
): Promise<Map<string, Record<string, number>>> {
  const sightings = await loadSightings(page);
  const totals = new Map<string, Record<string, number>>();
  for (let number = 1; number <= length; number++) {
    await expect(page.getByText(`Photo ${String(number)} of ${String(length)}`)).toBeVisible();
    const photo = page.getByRole('img', { name: 'The birds to count' });
    await expect(photo).toBeVisible();
    const sighting = sightings.get((await photo.getAttribute('src')) ?? '');
    if (!sighting) throw new Error('The photo has not been counted');
    const total = totals.get(sighting.name) ?? {};
    for (const [kind, count] of Object.entries(sighting.counts)) {
      total[kind] = (total[kind] ?? 0) + count;
    }
    totals.set(sighting.name, total);
    const next = page.getByRole('button', { name: /Next photo|Write the report/ });
    await expect(next).toBeInViewport({ ratio: 1 });
    await next.click();
  }
  return totals;
}

/** Reports these numbers of birds, by species and kind. */
export async function fileReport(
  page: Page,
  totals: ReadonlyMap<string, Record<string, number>>,
): Promise<void> {
  for (const [name, counts] of totals) {
    for (const [kind, count] of Object.entries(counts)) {
      await page.getByRole('textbox', { name: `${name}: ${kind}` }).fill(String(count));
    }
  }
  await page.getByRole('button', { name: 'File the report' }).click();
}
