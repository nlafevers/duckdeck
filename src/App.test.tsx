import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { makeAttempt, makeAttemptV2, makePlayableManifest } from './content/fixtures';
import { namedSpecies, type Attempt } from './game/attempt';
import { serviceUrl } from './account/service';
import { toLocalDate } from './daily/dates';
import { buildDailyPool } from './daily/pool';
import { nameSchema, type DailyRound } from './daily/protocol';
import type { Verdict } from './sharing/protocol';
import {
  confirmTable,
  elsewhere,
  emptyTable,
  fillTable,
  setBagLimit,
  type BagLimits,
} from './bag-limits/bag-limits';
import { collection } from './packs/collection';
import { stateRegulations } from './packs/regulations';
import { FakeCache } from './offline/fake-cache';
import { findViolation, type HuntedBird } from './hunt/hunt-judge';
import { savedHuntSchema } from './hunt/hunt-log';
import type { Awards } from './progress/journal';
import { savedSurveySchema } from './survey/survey-log';
import { listAttempts, recordAttempt } from './storage/attempt-log';
import { listHunts, recordHunt } from './storage/hunt-log';
import { saveAccount } from './account/saved-account';
import { saveDaily } from './daily/saved-daily';
import { loadSharedPhotos, saveSharedPhotos } from './sharing/saved-shared-photos';
import { saveBagLimits } from './bag-limits/saved-bag-limits';
import { listSurveys, recordSurvey } from './storage/survey-log';

vi.mock('./storage/attempt-log', () => ({ listAttempts: vi.fn(), recordAttempt: vi.fn() }));

vi.mock('./storage/hunt-log', () => ({ listHunts: vi.fn(), recordHunt: vi.fn() }));

vi.mock('./storage/survey-log', () => ({ listSurveys: vi.fn(), recordSurvey: vi.fn() }));

vi.mock(import('./packs/site-packs'), async (load) => ({
  ...(await load()),
  sitePackIds: ['test-pack'],
}));

const manifest = makePlayableManifest();
const names = new Map(manifest.taxa.map(({ id, commonName }) => [id, commonName]));

beforeEach(() => {
  vi.mocked(listAttempts).mockResolvedValue([]);
  vi.mocked(recordAttempt).mockResolvedValue();
  vi.mocked(listHunts).mockResolvedValue([]);
  vi.mocked(recordHunt).mockResolvedValue();
  vi.mocked(listSurveys).mockResolvedValue([]);
  vi.mocked(recordSurvey).mockResolvedValue();
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(Response.json(manifest))),
  );
});

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

afterEach(() => {
  // The results service takes only records that fit these.
  for (const [hunt] of vi.mocked(recordHunt).mock.calls) {
    expect(savedHuntSchema.parse(hunt)).toEqual(hunt);
  }
  for (const [survey] of vi.mocked(recordSurvey).mock.calls) {
    expect(savedSurveySchema.parse(survey)).toEqual(survey);
  }
});

const levels = {
  beginner: 'I’m new to ducks',
  average: 'I know the common ones',
  expert: 'I know them well',
};

/** Starts a player's first round, which asks what they know. */
async function startRound(level: keyof typeof levels = 'beginner') {
  render(<App />);
  await userEvent.click(await screen.findByRole('button', { name: 'Learning Mode' }));
  await userEvent.click(screen.getByRole('button', { name: levels[level] }));
}

/** jsdom does not load images, so tests say when the photo has arrived. */
function photo() {
  return screen.getByAltText('The bird to identify');
}

function rightAnswer(): string {
  const { taxon } =
    manifest.photos.find(({ imageUrl }) => imageUrl === photo().getAttribute('src')) ?? {};
  const name = names.get(taxon ?? '');
  if (!name) throw new Error('The photo is not in the pack');
  return name;
}

function choices() {
  return within(screen.getByRole('group', { name: 'Choices' })).getAllByRole('button');
}

async function answer(correctly: boolean): Promise<string> {
  const right = rightAnswer();
  fireEvent.load(photo());
  const nameBox = screen.queryByRole('textbox', { name: 'Species name' });
  if (nameBox) {
    const wrong = [...names.values()].find((name) => name !== right) ?? '';
    await userEvent.type(nameBox, `${correctly ? right : wrong}{Enter}`);
  } else {
    const choice = choices().find((button) => (button.textContent === right) === correctly);
    if (!choice) throw new Error('No such choice');
    await userEvent.click(choice);
  }
  // Every photo in the fixture shows an adult drake in breeding plumage.
  for (const [question, trait] of [
    ['Drake or hen?', 'Drake'],
    ['Adult or young?', 'Adult'],
    ['Eclipse plumage?', 'No'],
  ] as const) {
    const options = screen.queryByRole('group', { name: question });
    if (options) await userEvent.click(within(options).getByRole('button', { name: trait }));
  }
  return right;
}

async function playRound(isRight: (card: number) => boolean, length = 10): Promise<string[]> {
  const missed: string[] = [];
  for (let card = 1; card <= length; card++) {
    expect(screen.getByText(`Card ${String(card)} of ${String(length)}`)).toBeInTheDocument();
    const name = await answer(isRight(card));
    if (!isRight(card)) missed.push(name);
    await userEvent.click(
      screen.getByRole('button', { name: card === length ? 'See results' : 'Next card' }),
    );
  }
  return missed;
}

/** Anything about badges and streaks. */
const rewards = /badge|streak|in a row/i;

/** Opens the app, and turns badges and streaks off. */
async function hideRewards() {
  render(<App />);
  await screen.findByRole('button', { name: 'Learning Mode' });
  await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
  await userEvent.click(screen.getByRole('checkbox', { name: 'Show badges and streaks' }));
  await userEvent.click(screen.getByRole('button', { name: 'Done' }));
}

describe('home screen', () => {
  it('shows the name, and warns that no expert checked the labels', async () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'DuckDeck' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Learning Mode' })).toBeDisabled();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Learning Mode' })).toBeEnabled();
    });
    expect(screen.getByText(/no expert has checked them/)).toBeInTheDocument();
  });

  it('lets the player try again when the pack does not load', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError('Failed to fetch'));
    render(<App />);
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: 'Learning Mode' })).toBeEnabled();
  });
});

describe('playing a round', () => {
  it('says so when the answer is right', async () => {
    await startRound();
    const name = await answer(true);
    expect(screen.getByRole('status')).toHaveTextContent(`Correct! The answer is ${name}`);
    expect(screen.getByText(/^Points: 1/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next card' })).toHaveFocus();
  });

  it('names the right answer when the answer is wrong', async () => {
    await startRound();
    const name = await answer(false);
    expect(screen.getByRole('status')).toHaveTextContent(`Not quite. The answer is ${name}`);
    expect(screen.getByText('Points: 0')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Choices' })).not.toBeInTheDocument();

    // The bird that the player chose is beside the right one.
    expect(screen.getByRole('article', { name: `The answer: ${name}` })).toBeInTheDocument();
    const [saved] = vi.mocked(recordAttempt).mock.calls[0] ?? [];
    if (saved?.formatVersion !== 7) throw new Error('The answer was not saved');
    const given = saved.parts[0]?.given ?? '';
    const chosen = screen.getByRole('article', { name: `You said: ${names.get(given) ?? ''}` });
    const shown = manifest.photos.find(({ id }) => id === saved.comparedWith);
    expect(shown?.taxon).toBe(given);
    expect(within(chosen).getByAltText(/./)).toHaveAttribute('src', shown?.imageUrl);
  });

  it('waits for the photo before accepting an answer', async () => {
    await startRound();
    // Now and then, the first question of a round asks for typing.
    const listControls = () => [
      ...(screen.queryByRole('group', { name: 'Choices' })
        ? choices()
        : [screen.getByRole('textbox', { name: 'Species name' })]),
      screen.getByRole('button', { name: 'I don’t know' }),
    ];
    for (const control of listControls()) expect(control).toBeDisabled();
    fireEvent.load(photo());
    for (const control of listControls()) expect(control).toBeEnabled();
  });

  it('credits the photo, and links to its page only after the answer', async () => {
    await startRound();
    expect(screen.getByText(/\(c\) A\. Photographer, some rights reserved/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'CC BY 4.0' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Original photo' })).not.toBeInTheDocument();
    await answer(true);
    expect(screen.getByRole('link', { name: 'Original photo' })).toHaveAttribute(
      'href',
      expect.stringContaining('https://www.inaturalist.org/observations/'),
    );
  });

  it('offers to retry or skip a photo that does not load', async () => {
    await startRound();
    fireEvent.error(photo());
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    fireEvent.error(photo());
    await userEvent.click(screen.getByRole('button', { name: 'Skip this photo' }));
    expect(screen.getByText('Card 2 of 10')).toBeInTheDocument();
    expect(recordAttempt).not.toHaveBeenCalled();
  });

  it('returns home when the player ends the round', async () => {
    await startRound();
    await userEvent.click(screen.getByRole('button', { name: 'End round' }));
    expect(screen.getByRole('button', { name: 'Learning Mode' })).toBeInTheDocument();
  });

  it('ends with the score, the species to review, and one saved answer per card', async () => {
    await startRound();
    const missed = await playRound((card) => card > 3);

    expect(screen.getByRole('heading', { name: 'Round complete' })).toBeInTheDocument();
    expect(screen.getByText('7 of 10 correct')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual(
      [...new Set(missed)].sort(),
    );

    const saved: Attempt[] = vi.mocked(recordAttempt).mock.calls.map(([attempt]) => attempt);
    expect(saved).toHaveLength(10);
    expect(new Set(saved.map(({ round }) => round)).size).toBe(1);
    expect(saved.filter(namedSpecies)).toHaveLength(7);
    expect(
      new Set(saved.map((attempt) => attempt.formatVersion === 7 && attempt.player)).size,
    ).toBe(1);

    await userEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(screen.getByText('Card 1 of 10')).toBeInTheDocument();
    expect(screen.getByText('Points: 0')).toBeInTheDocument();
  });

  it('can be played to the end when answers cannot be saved', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(recordAttempt).mockRejectedValue(new DOMException('No storage', 'SecurityError'));
    await startRound();
    await playRound(() => true);
    expect(screen.getByText('10 of 10 correct')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('could not be saved');
  });
});

describe('settings', () => {
  async function openSettings() {
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Settings' }));
  }

  it('starts with everything selected except look-alikes from other flyways', async () => {
    await openSettings();
    expect(screen.getByRole('checkbox', { name: 'East' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'West' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Test pack' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /look-alikes/ })).not.toBeChecked();
    expect(screen.getByRole('status')).toHaveTextContent('6 species');
  });

  it('keeps at least one flyway and one pack selected', async () => {
    await openSettings();
    expect(screen.getByRole('checkbox', { name: 'Test pack' })).toBeDisabled();
    await userEvent.click(screen.getByRole('checkbox', { name: 'East' }));
    expect(screen.getByRole('checkbox', { name: 'West' })).toBeDisabled();
    await userEvent.click(screen.getByRole('checkbox', { name: 'East' }));
    expect(screen.getByRole('checkbox', { name: 'West' })).toBeEnabled();
  });

  it('applies the choices and remembers them', async () => {
    await openSettings();
    await userEvent.click(screen.getByRole('checkbox', { name: 'East' }));
    await userEvent.click(screen.getByRole('checkbox', { name: /look-alikes/ }));
    expect(screen.getByRole('status')).toHaveTextContent('5 species');
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByText('Test pack · West')).toBeInTheDocument();

    cleanup();
    await openSettings();
    expect(screen.getByRole('checkbox', { name: 'East' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: /look-alikes/ })).toBeChecked();
  });

  it('explains when the choices leave too few birds', async () => {
    const taxonRegions = manifest.taxonRegions.filter(
      ({ taxon, region }) => region === 'east' || taxon === 'mallard',
    );
    vi.mocked(fetch).mockResolvedValue(Response.json({ ...manifest, taxonRegions }));
    await openSettings();
    await userEvent.click(screen.getByRole('checkbox', { name: 'East' }));
    expect(screen.getByRole('status')).toHaveTextContent('too few birds');
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByRole('button', { name: 'Learning Mode' })).toBeDisabled();
    expect(screen.getByText(/too few birds/)).toBeInTheDocument();
  });
});

describe('starting out', () => {
  it('asks new players once what they know, and remembers it', async () => {
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Learning Mode' }));
    expect(screen.getByRole('heading', { name: 'How well do you know ducks?' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    await userEvent.click(screen.getByRole('button', { name: 'Learning Mode' }));
    await userEvent.click(screen.getByRole('button', { name: levels.average }));
    expect(screen.getByText('Card 1 of 10')).toBeInTheDocument();

    cleanup();
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('radio', { name: levels.average })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: levels.beginner }));
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    await userEvent.click(screen.getByRole('button', { name: 'Learning Mode' }));
    expect(screen.getByText('Card 1 of 10')).toBeInTheDocument();
  });

  it('does not ask players who have answered before, and learns from what they saved', async () => {
    const { cards, photos } = manifest;
    const old = cards.map(({ id, photo: photoId }): Attempt => {
      const taxon = photos.find((entry) => entry.id === photoId)?.taxon ?? '';
      return makeAttemptV2({ card: id, taxon, answer: taxon, choices: [], format: 'typed' });
    });
    vi.mocked(listAttempts).mockResolvedValue(old);
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Learning Mode' }));
    // The answers show an expert, for whom this pack is too easy.
    expect(
      screen.getByRole('heading', { name: 'You have outgrown these birds' }),
    ).toBeInTheDocument();
  });
});

describe('adapting to the player', () => {
  it('lets players practice birds that they have outgrown', async () => {
    await startRound('expert');
    expect(screen.getByRole('heading', { name: 'You have outgrown these birds' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Practice anyway' }));
    await playRound(() => true);
    expect(screen.getByText(/You have outgrown Learning Mode/)).toBeInTheDocument();
  });

  it('can be played when the saved answers cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(listAttempts).mockRejectedValue(new DOMException('No storage', 'SecurityError'));
    await startRound();
    await playRound(() => true);
    expect(screen.getByText('10 of 10 correct')).toBeInTheDocument();
  });
});

describe('points and rewards', () => {
  it('adds up the points of a round, and lists the birds that the player knows', async () => {
    await startRound();
    await playRound(() => true);
    const [, points] = /^\+([\d.]+) points$/.exec(screen.getByText(/^\+/).textContent) ?? [];
    // Every card earns at least one point.
    expect(Number(points)).toBeGreaterThanOrEqual(10);
    expect(screen.getByText(/1-day streak$/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Home' }));
    expect(screen.getByText(`${String(points)} points`)).toBeInTheDocument();
    expect(screen.getByText('1-day streak')).toBeInTheDocument();
    const played = vi.mocked(recordAttempt).mock.calls.map(([{ taxon }]) => names.get(taxon) ?? '');
    for (const name of played) {
      expect(screen.getByText(/you know them now/)).toHaveTextContent(name);
    }
    expect(screen.queryByText(/due for review/)).not.toBeInTheDocument();
  });

  it('says which birds are rusty', async () => {
    const card = manifest.cards.find(({ id }) => id === 'inat-1-full');
    if (!card) throw new Error('The fixture has no Mallard');
    vi.mocked(listAttempts).mockResolvedValue([
      makeAttempt({ card: card.id, photo: card.photo, given: 'redhead' }),
      makeAttempt({ card: card.id, photo: card.photo, given: 'redhead' }),
    ]);
    render(<App />);
    expect(await screen.findByText(/due for review/)).toHaveTextContent(
      'Rusty (due for review): Mallard',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Field journal' }));
    expect(screen.getByRole('region', { name: 'Dabbling ducks' })).toHaveTextContent('Rusty');
  });

  it('shows species streaks after an answer, in the summary, and in the journal', async () => {
    const coot = manifest.photos.find(({ taxon }) => taxon === 'american-coot');
    const card = manifest.cards.find(({ photo }) => photo === coot?.id);
    if (!card) throw new Error('The fixture has no coot');
    vi.mocked(listAttempts).mockResolvedValue(
      Array.from({ length: 7 }, () => makeAttempt({ card: card.id, taxon: 'american-coot' })),
    );
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Field journal' }));
    const rails = screen.getByRole('region', { name: 'Rails, gallinules, and coots' });
    expect(rails).toHaveTextContent('7 in a row · 1 of 9');
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));

    await userEvent.click(screen.getByRole('button', { name: 'Learning Mode' }));
    let best = 7;
    for (let number = 1; number <= 10; number++) {
      if ((await answer(true)) === 'American Coot') {
        best += 1;
        expect(screen.getByRole('status')).toHaveTextContent(
          `Species streak: ${String(best)} in a row!`,
        );
      }
      await userEvent.click(screen.getByRole('button', { name: /Next card|See results/ }));
    }
    if (best > 7) {
      expect(screen.getByText(/Species streaks:/)).toHaveTextContent(
        `American Coot ${String(best)}`,
      );
    }
  });

  it('keeps mastered species and badges that were earned before', async () => {
    localStorage.setItem(
      'duckdeck.awards',
      JSON.stringify({ mastered: ['redhead'], badges: ['east/diver'] }),
    );
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Field journal' }));
    expect(screen.getByText('1 of 6 species mastered')).toBeInTheDocument();
    const divers = screen.getByRole('region', { name: 'Diving ducks' });
    expect(within(divers).getByText('Mastered')).toBeInTheDocument();
    expect(divers).toHaveTextContent('East: badge earned');
    expect(screen.getByRole('region', { name: 'Dabbling ducks' })).toHaveTextContent(
      'East: 0 of 2',
    );
  });

  it('hides badges and streaks when the player turns them off, but keeps counting', async () => {
    const modes = ['learning', 'id-challenge'] as const;
    vi.mocked(listAttempts).mockResolvedValue(
      modes.flatMap((mode) =>
        manifest.taxa.flatMap(({ id }) =>
          Array.from({ length: 6 }, () =>
            makeAttempt({ mode, taxon: id, answeredAt: new Date().toISOString() }),
          ),
        ),
      ),
    );
    const toggle = async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
      await userEvent.click(screen.getByRole('checkbox', { name: 'Show badges and streaks' }));
      await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    };
    const openJournal = () =>
      userEvent.click(screen.getByRole('button', { name: 'Field journal' }));
    render(<App />);
    expect(await screen.findByText('1-day streak')).toBeInTheDocument();
    await toggle();
    expect(screen.queryByText(rewards)).not.toBeInTheDocument();
    await openJournal();
    expect(screen.getByText('0 of 6 species mastered')).toBeInTheDocument();
    expect(screen.queryByText(rewards)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));

    await userEvent.click(screen.getByRole('button', { name: 'ID Challenge Mode' }));
    await userEvent.click(screen.getByRole('button', { name: 'Start challenge' }));
    for (let card = 1; card <= 10; card++) {
      await answer(true);
      expect(screen.queryByText(rewards)).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: /Next card|See results/ }));
    }
    expect(screen.getByText('10 of 10 correct')).toBeInTheDocument();
    expect(screen.queryByText(rewards)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Home' }));
    await toggle();
    expect(screen.getByText('1-day streak')).toBeInTheDocument();
    await openJournal();
    expect(screen.getAllByText(/6 in a row/).length).toBeGreaterThan(0);
  });

  it('plays rounds of the length that the player chose, and remembers it', async () => {
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('radio', { name: '10' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: '20' }));
    expect(screen.getByRole('status')).toHaveTextContent('play shorter rounds');
    await userEvent.click(screen.getByRole('radio', { name: '5' }));
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));

    cleanup();
    await startRound();
    expect(screen.getByText('Card 1 of 5')).toBeInTheDocument();
  });
});

describe('ID Challenge Mode', () => {
  async function openChallenge() {
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'ID Challenge Mode' }));
  }

  function savedAnswers() {
    return vi.mocked(recordAttempt).mock.calls.map(([attempt]) => attempt);
  }

  it('plays what the player chose, and remembers the choices', async () => {
    await openChallenge();
    expect(screen.getByRole('heading', { name: 'ID Challenge Mode' })).toHaveFocus();
    // All six birds of the fixture fit among the choices, so there is nothing to type.
    expect(screen.getByText(/you choose among all of them/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: /sex, age, and eclipse/ }));
    await userEvent.selectOptions(screen.getByLabelText('To answer'), '20 seconds');
    await userEvent.selectOptions(screen.getByLabelText('To see the photo'), '5 seconds');
    await userEvent.click(screen.getByRole('button', { name: 'Start challenge' }));

    // Coots have no more to tell than their age.
    expect(screen.getByText(/^Then: .*age/)).toBeInTheDocument();
    expect(choices()).toHaveLength(6);
    await answer(true);
    expect(savedAnswers()).toMatchObject([
      { mode: 'id-challenge', birdSet: 'all', answerLimitMs: 20_000, photoLimitMs: 5_000 },
    ]);

    await userEvent.click(screen.getByRole('button', { name: 'End challenge' }));
    await userEvent.click(screen.getByRole('button', { name: 'ID Challenge Mode' }));
    expect(screen.getByLabelText('To answer')).toHaveDisplayValue('20 seconds');
    expect(screen.getByLabelText('To see the photo')).toHaveDisplayValue('5 seconds');
  });

  it('keeps its own points, and sends missed birds to Learning Mode', async () => {
    await openChallenge();
    await userEvent.click(screen.getByRole('button', { name: 'Start challenge' }));
    const missed = await playRound((card) => card > 2);
    expect(screen.getByRole('heading', { name: 'Challenge complete' })).toBeInTheDocument();
    expect(screen.getByText('8 of 10 correct')).toBeInTheDocument();
    // Comparisons are for Learning Mode, even when a photo of the other bird is at hand.
    for (const saved of savedAnswers()) expect(saved).toMatchObject({ comparedWith: null });
    expect(screen.getByText(/your next rounds of Learning Mode/)).toBeInTheDocument();
    const toReview = [...new Set(missed)].sort();
    expect(screen.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual(toReview);

    await userEvent.click(screen.getByRole('button', { name: 'Home' }));
    const points = savedAnswers()
      .flatMap((attempt) => (attempt.formatVersion === 7 ? attempt.parts : []))
      .reduce((sum, part) => sum + part.points, 0);
    expect(screen.getByRole('button', { name: 'ID Challenge Mode' })).toHaveTextContent(
      `${String(Math.round(points * 10) / 10)} points`,
    );
    expect(screen.getByRole('button', { name: 'Learning Mode' })).not.toHaveTextContent('points');
    expect(screen.getByText(/due for review/)).toHaveTextContent(toReview.join(', '));

    // New players still say what they know. Experts have nothing to learn here but those birds.
    await userEvent.click(screen.getByRole('button', { name: 'Learning Mode' }));
    await userEvent.click(screen.getByRole('button', { name: levels.expert }));
    const asked: string[] = [];
    for (const [index] of toReview.entries()) {
      const count = `Card ${String(index + 1)} of ${String(toReview.length)}`;
      expect(screen.getByText(count)).toBeInTheDocument();
      asked.push(await answer(true));
      await userEvent.click(screen.getByRole('button', { name: /Next card|See results/ }));
    }
    expect(asked.sort()).toEqual(toReview);
  });

  it('gives a badge for telling look-alikes apart, and keeps it', async () => {
    const earlier = (taxon: string, marks: string) =>
      Array.from(marks, (mark) =>
        makeAttempt({
          mode: 'id-challenge',
          birdSet: 'all',
          answeredAt: new Date().toISOString(),
          taxon,
          given: mark === '+' ? taxon : 'mallard',
        }),
      );
    vi.mocked(listAttempts).mockResolvedValue([
      ...earlier('canvasback', '++++++++++'),
      ...earlier('redhead', '-++++++++'),
    ]);
    // With photos of only two birds, the round asks about every photo, so Redheads come up.
    const photos = manifest.photos.filter(({ taxon }) => ['redhead', 'bufflehead'].includes(taxon));
    const ids = new Set(photos.map(({ id }) => id));
    const cards = manifest.cards.filter(({ photo }) => ids.has(photo));
    vi.mocked(fetch).mockImplementation(() =>
      Promise.resolve(Response.json({ ...manifest, photos, cards })),
    );
    await openChallenge();
    await userEvent.click(screen.getByRole('button', { name: 'Start challenge' }));
    await playRound(() => true, photos.length);
    expect(screen.getByText(/You can tell them apart/)).toHaveTextContent('Canvasback and Redhead');

    cleanup();
    vi.mocked(listAttempts).mockResolvedValue([]);
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Field journal' }));
    const group = screen.getByRole('region', { name: 'Look-alikes in ID Challenge Mode' });
    expect(within(group).getAllByText('Badge earned')).toHaveLength(1);
  });

  it('shows special streaks on the home screen', async () => {
    const [first] = manifest.photos;
    if (!first) throw new Error('The fixture has no photos');
    const hen = { ...first, id: 'hen-photo', tags: { ...first.tags, sex: 'female' as const } };
    vi.mocked(fetch).mockImplementation(() =>
      Promise.resolve(Response.json({ ...manifest, photos: [...manifest.photos, hen] })),
    );
    const answeredAt = new Date().toISOString();
    vi.mocked(listAttempts).mockResolvedValue(
      Array.from({ length: 12 }, () =>
        makeAttempt({
          mode: 'id-challenge',
          birdSet: 'all',
          answeredAt,
          photo: hen.id,
          taxon: hen.taxon,
          given: hen.taxon,
        }),
      ),
    );
    render(<App />);
    expect(await screen.findByText(/hens \(12 cards\)/)).toHaveTextContent('Special streaks:');
  });

  it('goes back to the setup from its summary', async () => {
    await openChallenge();
    await userEvent.click(screen.getByRole('button', { name: 'Start challenge' }));
    await playRound(() => true);
    await userEvent.click(screen.getByRole('button', { name: 'Change challenge' }));
    expect(screen.getByRole('button', { name: 'Start challenge' })).toBeInTheDocument();
  });
});

describe('the daily challenge', () => {
  const pool = buildDailyPool([manifest]);
  const today = toLocalDate(new Date());
  const round: DailyRound = {
    date: today,
    id: '11111111-1111-4111-8111-111111111111',
    questions: pool.slice(0, 10).map(({ card, way, choices }) => ({ card, way, choices })),
  };
  const other = { place: 1, points: 200, name: 'Quiet Pintail 42' };
  /** What the results service was asked, and what it got. */
  let calls: [route: string, body?: unknown][];
  let name: string | null;
  let hasScore: boolean;
  let isDown: boolean;

  function answerAs(route: string): Response {
    const ranking = {
      players: hasScore ? 2 : 1,
      top: hasScore && name !== null ? [other, { place: 2, points: 90, name }] : [other],
      own: hasScore ? { place: 2, points: 90 } : null,
    };
    if (route.startsWith('GET /daily/board')) {
      return Response.json({ name, week: ranking, month: ranking });
    }
    if (route.startsWith('GET /daily')) return Response.json(round);
    if (route === 'GET /account/names') {
      return Response.json({ names: ['Misty Teal 17', 'Brave Coot 23'] });
    }
    return new Response(null, { status: 204 });
  }

  beforeEach(() => {
    calls = [];
    name = null;
    hasScore = false;
    isDown = false;
    vi.mocked(fetch).mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (!url.startsWith(serviceUrl)) return Promise.resolve(Response.json(manifest));
      if (isDown) return Promise.reject(new TypeError('Failed to fetch'));
      const route = `${init?.method ?? 'GET'} ${url.slice(serviceUrl.length)}`;
      const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push(body === undefined ? [route] : [route, body]);
      if (route === 'POST /account/name') name = nameSchema.parse(body).name;
      if (route === 'POST /daily/score') hasScore = true;
      if (route === 'DELETE /account/name') [name, hasScore] = [null, false];
      return Promise.resolve(answerAs(route));
    });
  });

  async function openDaily() {
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Daily Challenge' }));
    expect(screen.getByRole('heading', { name: 'Daily Challenge' })).toHaveFocus();
  }

  const press = async (label: string) =>
    userEvent.click(await screen.findByRole('button', { name: label }));

  it('is played once, and can be finished later', async () => {
    await openDaily();
    await press('Start the challenge');
    expect(photo().getAttribute('src')).toBe(
      manifest.photos.find(({ id }) => id === pool[0]?.photo)?.imageUrl,
    );
    await answer(true);
    await userEvent.click(screen.getByRole('button', { name: 'Next card' }));
    await answer(false);
    await userEvent.click(screen.getByRole('button', { name: 'End challenge' }));

    await press('Go on with card 3');
    for (let card = 3; card <= 10; card++) {
      expect(screen.getByText(`Card ${String(card)} of 10`)).toBeInTheDocument();
      await answer(true);
      await userEvent.click(screen.getByRole('button', { name: /Next card|See results/ }));
    }
    const result = screen.getByRole('region', { name: 'Your result' });
    expect(result).toHaveTextContent('9 of 10 correct');
    expect(within(result).getAllByRole('listitem')).toHaveLength(10);
    expect(within(result).getAllByRole('listitem')[1]).toHaveTextContent('you said');
    expect(screen.queryByRole('button', { name: /Start|Go on/ })).not.toBeInTheDocument();

    const saved = vi.mocked(recordAttempt).mock.calls.map(([attempt]) => attempt);
    expect(saved).toHaveLength(10);
    for (const attempt of saved) {
      expect(attempt).toMatchObject({
        mode: 'id-challenge',
        birdSet: 'daily',
        round: round.id,
        answerLimitMs: 20_000,
      });
    }

    await userEvent.click(screen.getByRole('button', { name: 'Home' }));
    expect(screen.getByRole('button', { name: 'Daily Challenge' })).toHaveAccessibleDescription(
      /Today: [\d.]+ points/,
    );
    // Without an account, the service learns nothing but the day.
    expect(new Set(calls.map(([route]) => route))).toEqual(
      new Set([`GET /daily?date=${today}`, `GET /daily/board?date=${today}`]),
    );
  });

  it('shows the leaderboard to everyone, and asks for an account to join it', async () => {
    await openDaily();
    const board = screen.getByRole('region', { name: 'Leaderboard' });
    expect(await within(board).findAllByText('Quiet Pintail 42')).toHaveLength(2);
    expect(board).toHaveTextContent('you need an account');
    expect(within(board).queryByRole('button', { name: /Join/ })).not.toBeInTheDocument();
  });

  it('puts players on the leaderboard after they join, and takes them off again', async () => {
    saveAccount({ session: 'secret', number: '1234ABCD', cursor: 0 });
    saveDaily({ round, sentAs: null });
    vi.mocked(listAttempts).mockResolvedValue(
      pool
        .slice(0, 10)
        .map(({ card, taxon }) => makeAttempt({ card, taxon, round: round.id, birdSet: 'daily' })),
    );
    await openDaily();
    await press('Join the leaderboard');
    expect(screen.getByText(/Everyone who opens DuckDeck can see the name/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Join the leaderboard' })).toBeDisabled();
    await userEvent.click(await screen.findByRole('radio', { name: 'Brave Coot 23' }));
    expect(calls.some(([route]) => route.startsWith('POST /daily'))).toBe(false);
    await press('Join the leaderboard');

    const week = await screen.findByRole('table', { name: /This week/ });
    await waitFor(() => {
      expect(within(week).getByRole('row', { name: /Brave Coot 23/ })).toHaveTextContent('(you)9');
    });
    expect(calls).toContainEqual(['POST /account/name', { name: 'Brave Coot 23' }]);
    expect(calls).toContainEqual([
      'POST /daily/score',
      { date: today, answers: pool.slice(0, 10).map(({ taxon }) => taxon) },
    ]);

    await press('Leave the leaderboard');
    expect(calls.some(([route]) => route.startsWith('DELETE'))).toBe(false);
    await press('Leave and delete');
    expect(await screen.findByRole('button', { name: 'Join the leaderboard' })).toBeEnabled();
    expect(screen.queryByText(/Brave Coot 23/)).not.toBeInTheDocument();
  });

  it('says so without a connection, and tries again', async () => {
    isDown = true;
    await openDaily();
    expect(await screen.findByText(/The daily challenge needs a connection/)).toBeInTheDocument();
    expect(await screen.findByText(/leaderboard cannot be reached/)).toBeInTheDocument();
    isDown = false;
    for (const button of screen.getAllByRole('button', { name: 'Try again' })) {
      await userEvent.click(button);
    }
    expect(await screen.findByRole('button', { name: 'Start the challenge' })).toBeEnabled();
    expect(await screen.findAllByRole('table')).toHaveLength(2);
  });

  it('asks for an update when the app lacks some of the photos', async () => {
    const [first, ...rest] = round.questions;
    if (!first) throw new Error('There are questions');
    saveDaily({
      round: { ...round, questions: [{ ...first, card: 'new-photo-full' }, ...rest] },
      sentAs: null,
    });
    await openDaily();
    expect(screen.getByRole('alert')).toHaveTextContent('open it again to update');
    expect(screen.queryByRole('button', { name: /Start/ })).not.toBeInTheDocument();
  });
});

describe('sharing photos', () => {
  const [inPack] = manifest.photos;
  let verdict: Verdict;
  let asked: unknown[];

  beforeEach(() => {
    asked = [];
    vi.mocked(fetch).mockImplementation((input, init) => {
      if (input === `${serviceUrl}/photos`) {
        asked.push(typeof init?.body === 'string' ? JSON.parse(init.body) : null);
        return Promise.resolve(Response.json(verdict));
      }
      if (typeof input === 'string' && input.startsWith(serviceUrl)) {
        return Promise.reject(new TypeError('Failed to fetch'));
      }
      return Promise.resolve(Response.json(manifest));
    });
  });

  async function openSharing() {
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Share your photos' }));
    expect(screen.getByRole('heading', { name: 'Share your photos' })).toHaveFocus();
  }

  async function shareLink(link: string) {
    const box = screen.getByRole('textbox', { name: 'Link to your observation' });
    await userEvent.clear(box);
    await userEvent.type(box, link);
    await userEvent.click(screen.getByRole('button', { name: 'Share' }));
  }

  it('explains the license to everyone, and needs an account for the link', async () => {
    await openSharing();
    const steps = screen.getByRole('region', { name: 'How it works' });
    expect(steps).toHaveTextContent('choose CC BY or CC0');
    expect(steps).toHaveTextContent('You cannot take either one back');
    expect(steps).toHaveTextContent('13 or older');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Account' }));
    expect(screen.getByRole('heading', { name: 'Account' })).toBeInTheDocument();
  });

  it('sends only the number, and lists the photo on this device', async () => {
    saveAccount({ session: 'secret', number: '1234ABCD', cursor: 0 });
    verdict = { result: 'shared', taxon: 'mallard', photos: 2, agreeing: 0 };
    await openSharing();
    await shareLink('https://www.inaturalist.org/observations/987654?tab=photos');
    expect(await screen.findByRole('status')).toHaveTextContent(
      /your 2 photos of this bird: Mallard.*two other people/,
    );
    expect(asked).toEqual([{ observation: 987654 }]);
    const list = screen.getByRole('region', { name: 'Shared from this device' });
    expect(within(list).getByRole('listitem')).toHaveTextContent('Mallard: not in the game yet');
    expect(loadSharedPhotos()).toEqual([{ observation: 987654, taxon: 'mallard' }]);
  });

  it('says why a photo cannot be used, and remembers nothing', async () => {
    saveAccount({ session: 'secret', number: '1234ABCD', cursor: 0 });
    await openSharing();
    await shareLink('https://example.com/duck.jpg');
    expect(await screen.findByRole('alert')).toHaveTextContent('not a link to an observation');
    expect(asked).toEqual([]);
    verdict = { result: 'license' };
    await shareLink('987654');
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Change it to CC BY or CC0');
    });
    expect(loadSharedPhotos()).toEqual([]);
  });

  it('says when a shared photo is in the game', async () => {
    const observation = Number(inPack?.sourceUrl.split('/').at(-1));
    saveSharedPhotos([{ observation, taxon: 'mallard' }]);
    await openSharing();
    expect(screen.getByRole('region', { name: 'Shared from this device' })).toHaveTextContent(
      'Mallard: in the game',
    );
  });
});

describe('Hunt Challenge Mode', () => {
  const limit = 4;

  /** Limits that a player entered and confirmed. Coots may not be hunted. */
  function confirmLimits() {
    const table = setBagLimit(emptyTable(elsewhere, collection, new Set()), 'ducks', limit);
    saveBagLimits({ region: elsewhere, tables: [confirmTable(table, new Date())] });
  }

  async function openHunt() {
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Hunt Challenge Mode' }));
  }

  /** Decides on the bird on screen, and returns its name. */
  async function decide(choose: (isLegal: boolean) => 'Fire' | 'Hold'): Promise<string> {
    const name = rightAnswer();
    fireEvent.load(photo());
    const action = choose(name !== 'American Coot');
    await userEvent.click(screen.getByRole('button', { name: action }));
    return name;
  }

  /** Confirms the stored limits of Maine, or what the player made of them. */
  function confirmMaine(change = (table: BagLimits) => table): BagLimits {
    const maine = stateRegulations.find(({ region }) => region === 'us-me');
    if (!maine) throw new Error('Maine has no stored limits');
    const table = confirmTable(change(fillTable(maine)), new Date());
    saveBagLimits({ region: table.region, tables: [table] });
    // The birds of the test pack live in a flyway without states.
    const taxonRegions = manifest.taxonRegions.map((entry) => ({
      ...entry,
      region: entry.region === 'east' ? 'atlantic-flyway' : entry.region,
    }));
    vi.mocked(fetch).mockImplementation(() =>
      Promise.resolve(Response.json({ ...manifest, taxonRegions })),
    );
    return table;
  }

  const rightly = (isLegal: boolean) => (isLegal ? 'Fire' : 'Hold');

  /** Hunts for ducks without a mistake until the bag is full. Every photo shows a drake. */
  async function fillBag({ bags }: BagLimits) {
    const taken: HuntedBird[] = [];
    while (!screen.queryByRole('heading', { name: 'Full bag!' })) {
      const name = rightAnswer();
      const taxon = manifest.taxa.find(({ commonName }) => commonName === name)?.id ?? '';
      const bird = { taxon, isHen: false };
      const isLegal = findViolation({ bags, closed: [] }, taken, bird) === null;
      if (isLegal) taken.push(bird);
      await decide(() => rightly(isLegal));
      await userEvent.click(screen.getByRole('button', { name: /Next bird|See results/ }));
    }
  }

  it('asks for confirmed bag limits first', async () => {
    await openHunt();
    expect(screen.getByRole('button', { name: 'Start hunting' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Set the bag limits' }));
    expect(screen.getByRole('heading', { name: 'Bag limits' })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('State'), 'Somewhere else');
    const ducks = screen.getByRole('group', { name: 'Ducks' });
    await userEvent.type(within(ducks).getByRole('spinbutton', { name: /Total a day/ }), '4');
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    // Entering numbers is not enough.
    expect(screen.getByRole('button', { name: 'Start hunting' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Set the bag limits' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirm these limits' }));
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByRole('button', { name: 'Start hunting' })).toBeEnabled();
    expect(screen.getByRole('note')).toHaveTextContent('For training only.');
  });

  it('plays a perfect hunt to a full bag, and adds up its score', async () => {
    confirmLimits();
    await openHunt();
    const stakes = screen.getByRole('status').textContent;
    const value = /A perfect hunt earns ([\d.]+) points/.exec(stakes)?.[1] ?? '';
    expect(Number(value)).toBeGreaterThan(limit);
    await userEvent.click(screen.getByRole('button', { name: 'Start hunting' }));
    const taken: string[] = [];
    while (taken.length < limit) {
      expect(screen.getByText(`In the bag: ${String(taken.length)} of 4`)).toBeInTheDocument();
      const name = await decide(rightly);
      if (name === 'American Coot') {
        expect(screen.getByRole('status')).toHaveTextContent('Right to hold. This is an American');
      } else {
        taken.push(name);
        expect(screen.getByRole('status')).toHaveTextContent(`Good shot! This is a ${name}`);
      }
      await userEvent.click(screen.getByRole('button', { name: /Next bird|See results/ }));
    }
    expect(screen.getByRole('heading', { name: 'Full bag!' })).toHaveFocus();
    expect(screen.getByText(`${value} points`)).toBeInTheDocument();
    expect(screen.getByText('You took 4 of 4 legal birds')).toBeInTheDocument();
    // The limits are the player's own, so the hunt counts toward the streak only.
    expect(screen.queryByText(/Badge earned/)).not.toBeInTheDocument();
    expect(vi.mocked(recordHunt).mock.lastCall).toMatchObject([
      { end: 'full-bag', taken: 4, legal: 4, badShots: 0, score: Number(value), region: elsewhere },
    ]);
    const answers = vi.mocked(recordAttempt).mock.calls.map(([attempt]) => attempt);
    expect(answers.filter(({ taxon }) => taxon !== 'american-coot')).toHaveLength(4);
    for (const saved of answers) expect(saved).toMatchObject({ mode: 'hunt-challenge' });

    await userEvent.click(screen.getByRole('button', { name: 'Home' }));
    expect(screen.getByRole('button', { name: 'Hunt Challenge Mode' })).toHaveTextContent(value);
  });

  it('gives badges for a perfect hunt with the limits of a state, and keeps them', async () => {
    const table = confirmMaine();
    await openHunt();
    await userEvent.click(screen.getByRole('button', { name: 'Start hunting' }));
    await fillBag(table);
    expect(screen.getAllByText(/Badge earned/).map(({ textContent }) => textContent)).toEqual([
      'Badge earned: Perfect hunt',
      'Badge earned: Clean bag, Atlantic Flyway',
      'Badge earned: Clean bag of ducks',
    ]);
    // One hunt is not a row yet.
    expect(screen.queryByText(/Hunts in a row/)).not.toBeInTheDocument();

    // A second hunt goes on with the streak, but earns nothing twice.
    await userEvent.click(screen.getByRole('button', { name: 'Hunt again' }));
    await fillBag(table);
    expect(screen.queryByText(/Badge earned/)).not.toBeInTheDocument();
    expect(screen.getByText(/Hunts in a row without a bad shot/)).toHaveTextContent(/: 2$/);

    await userEvent.click(screen.getByRole('button', { name: 'Home' }));
    await userEvent.click(screen.getByRole('button', { name: 'Field journal' }));
    const hunts = screen.getByRole('region', { name: 'Hunt Challenge Mode' });
    expect(hunts).toHaveTextContent('Perfect hunt: badge earned');
    expect(hunts).toHaveTextContent('Clean bag, Pacific Flyway: not yet');
    expect(hunts).toHaveTextContent('Hunts in a row without a bad shot: 2');
    const { badges } = JSON.parse(localStorage.getItem('duckdeck.awards') ?? '{}') as Awards;
    expect(badges).toContain('hunt/perfect');
  });

  it('gives no badge for limits that the player changed', async () => {
    const table = confirmMaine((stored) => setBagLimit(stored, 'ducks', limit));
    await openHunt();
    await userEvent.click(screen.getByRole('button', { name: 'Start hunting' }));
    await fillBag(table);
    expect(screen.queryByText(/Badge earned/)).not.toBeInTheDocument();
    expect(vi.mocked(recordHunt).mock.lastCall).toMatchObject([{ region: 'us-me', season: null }]);
  });

  it('shows no badges and streaks when the player turned them off', async () => {
    const table = confirmMaine();
    await hideRewards();
    await userEvent.click(screen.getByRole('button', { name: 'Hunt Challenge Mode' }));
    await userEvent.click(screen.getByRole('button', { name: 'Start hunting' }));
    await fillBag(table);
    await userEvent.click(screen.getByRole('button', { name: 'Hunt again' }));
    await fillBag(table);
    expect(screen.queryByText(rewards)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Home' }));
    await userEvent.click(screen.getByRole('button', { name: 'Field journal' }));
    expect(screen.queryByText(rewards)).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Hunt Challenge Mode' })).not.toBeInTheDocument();
  });

  it('ends a strict hunt after a bad shot, which takes points off the lifetime score', async () => {
    confirmLimits();
    await openHunt();
    await userEvent.click(screen.getByRole('checkbox', { name: /Strict hunt/ }));
    await userEvent.click(screen.getByRole('radio', { name: '2' }));
    await userEvent.click(screen.getByRole('button', { name: 'Start hunting' }));
    // Letting every duck go until a coot comes by.
    for (;;) {
      const name = await decide((isLegal) => (isLegal ? 'Hold' : 'Fire'));
      if (name === 'American Coot') break;
      expect(screen.getByRole('status')).toHaveTextContent('You let a legal bird go.');
      await userEvent.click(screen.getByRole('button', { name: 'Next bird' }));
    }
    expect(screen.getByRole('status')).toHaveTextContent('Bad shot. This is an American Coot.');
    await userEvent.click(screen.getByRole('button', { name: 'See results' }));
    expect(screen.getByRole('heading', { name: 'The hunt is over' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Bad shots' })).toHaveTextContent('American Coot');
    expect(screen.getByRole('region', { name: 'Species to review' })).toHaveTextContent(
      'American Coot',
    );
    const [saved] = vi.mocked(recordHunt).mock.lastCall ?? [];
    expect(saved).toMatchObject({ end: 'bad-shot', badShots: 1, strict: true, badShotCost: 2 });
    expect(saved?.score).toBeCloseTo(-2 * (saved?.value ?? 0));
    await userEvent.click(screen.getByRole('button', { name: 'Home' }));
    expect(screen.getByRole('button', { name: 'Hunt Challenge Mode' })).toHaveTextContent(
      `${String(saved?.score)} points`,
    );
  });

  it('asks for the name after a shot, and does not show the bag when the player counts', async () => {
    confirmLimits();
    await openHunt();
    await userEvent.click(screen.getByRole('checkbox', { name: /Keep count/ }));
    await userEvent.click(screen.getByRole('radio', { name: 'Type its name' }));
    await userEvent.click(screen.getByRole('button', { name: 'Start hunting' }));
    expect(screen.queryByText(/In the bag/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Score/)).not.toBeInTheDocument();
    const name = await decide(() => 'Fire');
    expect(screen.getByRole('heading', { name: 'What did you shoot?' })).toHaveFocus();
    // The verdict waits, because it could give the name away.
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    await userEvent.type(screen.getByRole('textbox', { name: 'Species name' }), `${name}{Enter}`);
    expect(screen.getByRole('status')).toHaveTextContent(`You named it right: ${name}.`);
    expect(vi.mocked(recordAttempt).mock.lastCall).toMatchObject([
      { typed: name, parts: [{ subject: 'harvest', given: 'fire' }, { subject: 'species' }] },
    ]);
  });

  /** Sets up a hunt with names, and shoots a legal bird without knowing its name. */
  async function shootUnknownBird(isStrict: boolean): Promise<string> {
    confirmLimits();
    await openHunt();
    const wrongNames = { name: /A wrong name counts as a bad shot/ };
    expect(screen.queryByRole('checkbox', wrongNames)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Choose its name among look-alikes' }));
    if (isStrict) await userEvent.click(screen.getByRole('checkbox', wrongNames));
    await userEvent.click(screen.getByRole('button', { name: 'Start hunting' }));
    let name = await decide(rightly);
    while (name === 'American Coot') {
      await userEvent.click(screen.getByRole('button', { name: 'Next bird' }));
      name = await decide(rightly);
    }
    await userEvent.click(screen.getByRole('button', { name: 'I don’t know' }));
    return name;
  }

  it('pays nothing for a legal bird that the player names wrong', async () => {
    await shootUnknownBird(false);
    expect(screen.getByRole('status')).toHaveTextContent(
      /Good shot!.*You did not know its name, so it earns nothing\./,
    );
    await userEvent.click(screen.getByRole('button', { name: 'End hunt' }));
    expect(screen.getByText('Legal birds named wrong: 1, for no points')).toBeInTheDocument();
    expect(screen.getByText('No bad shots')).toBeInTheDocument();
    expect(vi.mocked(recordHunt).mock.lastCall).toMatchObject([{ misnamed: 1, score: 0 }]);
  });

  it('counts a wrong name as a bad shot when the player chose so', async () => {
    const name = await shootUnknownBird(true);
    expect(screen.getByRole('status')).toHaveTextContent(
      /Bad shot\..*It was legal, but you named it wrong\. It costs [\d.]+ points\./,
    );
    await userEvent.click(screen.getByRole('button', { name: 'End hunt' }));
    const bad = screen.getByRole('region', { name: 'Bad shots' });
    expect(bad).toHaveTextContent(name);
    expect(bad).toHaveTextContent('You did not know its name.');
    const [saved] = vi.mocked(recordHunt).mock.lastCall ?? [];
    expect(saved).toMatchObject({ strictNaming: true, misnamed: 1, badShots: 1 });
    expect(saved?.score).toBeCloseTo(-(saved?.value ?? 0));
  });
});

describe('playing offline', () => {
  let cache: FakeCache;

  function goOffline(offline: boolean) {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(!offline);
    act(() => {
      window.dispatchEvent(new Event(offline ? 'offline' : 'online'));
    });
  }

  beforeEach(() => {
    cache = new FakeCache();
    vi.stubGlobal('caches', { open: () => Promise.resolve(cache) });
    Object.defineProperty(navigator, 'serviceWorker', { value: {}, configurable: true });
    vi.mocked(fetch).mockImplementation((url) =>
      Promise.resolve(
        (url as string).endsWith('.json') ? Response.json(manifest) : new Response('photo'),
      ),
    );
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'serviceWorker');
  });

  async function openDownloads() {
    await userEvent.click(await screen.findByRole('button', { name: 'Play offline' }));
    return within(await screen.findByRole('region', { name: 'Test pack' }));
  }

  it('downloads the photos of a flyway, and removes only what no other flyway needs', async () => {
    render(<App />);
    const pack = await openDownloads();
    expect(pack.getByText('18 photos, 3.6 MB')).toBeInTheDocument();
    expect(pack.getByText('15 photos, 3.0 MB')).toBeInTheDocument();

    await userEvent.click(pack.getByRole('button', { name: 'Download Test pack, West' }));
    expect(await pack.findByText('15 photos, on this device')).toBeInTheDocument();
    expect(pack.getByText('18 photos, 3 left to download, 0.6 MB')).toBeInTheDocument();
    expect(cache.saved.size).toBe(15);

    await userEvent.click(pack.getByRole('button', { name: 'Download Test pack, East' }));
    expect(await pack.findByText('18 photos, on this device')).toBeInTheDocument();
    await userEvent.click(pack.getByRole('button', { name: 'Remove Test pack, East' }));
    expect(await screen.findByText('On this device: 15 photos, 3.0 MB')).toBeInTheDocument();

    // The choice is remembered, so the photos can still be removed later.
    cleanup();
    render(<App />);
    await userEvent.click(
      (await openDownloads()).getByRole('button', { name: 'Remove Test pack, West' }),
    );
    expect(await screen.findByText('On this device: 0 photos, 0 MB')).toBeInTheDocument();
    expect(cache.saved.size).toBe(0);
  });

  it('removes photos that no pack uses anymore', async () => {
    const [current] = manifest.photos;
    const old = 'https://old.example.org/photo.jpg';
    for (const url of [old, current?.imageUrl ?? '']) await cache.put(url, new Response());
    localStorage.setItem('duckdeck.downloads', JSON.stringify(['test-pack/east']));
    render(<App />);
    await waitFor(() => {
      expect(cache.saved.has(old)).toBe(false);
    });
    expect(cache.saved.has(current?.imageUrl ?? '')).toBe(true);
  });

  it('says so when a download fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(<App />);
    const pack = await openDownloads();
    vi.mocked(fetch).mockRejectedValue(new TypeError('Failed to fetch'));
    await userEvent.click(pack.getByRole('button', { name: 'Download Test pack, West' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Check your connection');

    vi.mocked(fetch).mockResolvedValue(new Response('photo'));
    vi.spyOn(cache, 'put').mockRejectedValue(new DOMException('Full', 'QuotaExceededError'));
    await userEvent.click(pack.getByRole('button', { name: 'Download Test pack, West' }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('out of space');
    });
  });

  it('can leave out other photos with a connection too, and remembers it', async () => {
    render(<App />);
    await openDownloads();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Use only downloaded photos' }));
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByText(/turn off “Use only downloaded photos”/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Learning Mode' })).toBeDisabled();

    const pack = await openDownloads();
    await userEvent.click(pack.getByRole('button', { name: 'Download Test pack, West' }));
    await pack.findByText('15 photos, on this device');
    cleanup();
    render(<App />);
    expect(await screen.findByText('Rounds use your downloaded photos.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Learning Mode' })).toBeEnabled();
  });

  it('draws only downloaded photos without a connection', async () => {
    render(<App />);
    expect(await screen.findByText('Test pack · All flyways')).toBeInTheDocument();
    goOffline(true);
    expect(screen.getByText(/too few downloaded photos/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Learning Mode' })).toBeDisabled();

    goOffline(false);
    const pack = await openDownloads();
    await userEvent.click(pack.getByRole('button', { name: 'Download Test pack, West' }));
    await pack.findByText('15 photos, on this device');
    goOffline(true);
    expect(pack.getByRole('button', { name: 'Download Test pack, East' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByText(/Rounds use your downloaded photos/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Learning Mode' }));
    await userEvent.click(screen.getByRole('button', { name: levels.beginner }));
    for (let card = 1; card <= 10; card++) {
      expect(cache.saved.has(photo().getAttribute('src') ?? '')).toBe(true);
      expect(await answer(true)).not.toBe('Wood Duck');
      await userEvent.click(screen.getByRole('button', { name: /Next card|See results/ }));
    }
    expect(screen.getByText('10 of 10 correct')).toBeInTheDocument();
  });
});

describe('the about and credits screens', () => {
  it('say on the home screen and in full that DuckDeck is for training only', async () => {
    render(<App />);
    expect(screen.getByText(/^For training only\. Check your current/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'About DuckDeck' }));
    const training = screen.getByRole('region', { name: 'For training only' });
    expect(training).toHaveTextContent('current regulations of your state or province');
    expect(training).toHaveTextContent('No expert has checked all of the photos');
    expect(screen.getByRole('region', { name: 'Your privacy' })).toHaveTextContent(
      'stay on this device',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Read the privacy note' }));
    expect(screen.getByRole('region', { name: 'For parents' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByRole('link', { name: 'duckdeck@obnubil8.click' })).toHaveAttribute(
      'href',
      expect.stringMatching(/^mailto:duckdeck@obnubil8\.click/),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByRole('button', { name: 'Learning Mode' })).toBeInTheDocument();
  });

  it('credit every photo of the installed packs, also from flyways that are turned off', async () => {
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Settings' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'West' }));
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    await userEvent.click(screen.getByRole('button', { name: 'About DuckDeck' }));
    await userEvent.click(screen.getByRole('button', { name: 'See the photo credits' }));
    const count = String(manifest.photos.length);
    expect(screen.getByText(new RegExp(`${count} photos by 1 photographer`))).toBeInTheDocument();
    const links = screen
      .getAllByRole('link', { name: 'Original photo', hidden: true })
      .map((link) => link.getAttribute('href'));
    expect(links.toSorted()).toEqual(manifest.photos.map((p) => p.sourceUrl).toSorted());
  });

  it('can be opened without the packs, except for the credits', async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError('Failed to fetch'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(<App />);
    await screen.findByRole('button', { name: 'Try again' });
    expect(screen.queryByRole('button', { name: 'Photo credits' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'About DuckDeck' }));
    expect(screen.queryByRole('button', { name: /photo credits/ })).not.toBeInTheDocument();
  });
});

describe('Survey Challenge Mode', () => {
  /** Every photo in the fixture shows drakes: one, or three on every third photo. */
  const counted = {
    ...manifest,
    cards: manifest.cards.map((card) => ({
      ...card,
      birds: manifest.photos.findIndex(({ id }) => id === card.photo) % 3 === 0 ? 3 : 1,
    })),
  };

  beforeEach(() => {
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(Response.json(counted)));
  });

  async function openSurvey() {
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Survey Challenge Mode' }));
    await userEvent.click(screen.getByRole('radio', { name: '5' }));
  }

  const surveyed = () => screen.getByAltText('The birds to count');

  /** Adds the birds on screen to the numbers so far. */
  function countBirds(totals: Map<string, number>) {
    const image = counted.photos.find((p) => p.imageUrl === surveyed().getAttribute('src'));
    const birds = counted.cards.find((card) => card.photo === image?.id)?.birds ?? 0;
    const name = names.get(image?.taxon ?? '') ?? '';
    totals.set(name, (totals.get(name) ?? 0) + birds);
  }

  /** Looks at five photos, and returns how many birds of each species there were. */
  async function watch(): Promise<Map<string, number>> {
    const totals = new Map<string, number>();
    for (let number = 1; number <= 5; number++) {
      expect(screen.getByText(`Photo ${String(number)} of 5`)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Next photo|Write the report/ })).toBeDisabled();
      countBirds(totals);
      fireEvent.load(surveyed());
      await userEvent.click(screen.getByRole('button', { name: /Next photo|Write the report/ }));
    }
    expect(screen.getByRole('heading', { name: 'What was there?' })).toHaveFocus();
    return totals;
  }

  async function fileReport(totals: Map<string, number>) {
    for (const [name, count] of totals) {
      await userEvent.type(screen.getByRole('textbox', { name: `${name}: Birds` }), String(count));
    }
    await userEvent.click(screen.getByRole('button', { name: 'File the report' }));
  }

  it('says so when no photo has been counted', async () => {
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(Response.json(manifest)));
    render(<App />);
    const button = await screen.findByRole('button', { name: 'Survey Challenge Mode' });
    await screen.findByRole('button', { name: 'Learning Mode' });
    expect(button).toBeDisabled();
  });

  it('pays the full value for a right report, and saves it', async () => {
    await openSurvey();
    const text = screen.getByRole('status').textContent;
    const value = /earns up to ([\d.]+) points/.exec(text)?.[1] ?? '';
    await userEvent.click(screen.getByRole('button', { name: 'Start the survey' }));
    const totals = await watch();
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
    await fileReport(totals);

    expect(screen.getByRole('heading', { name: 'A perfect report!' })).toHaveFocus();
    expect(screen.getByText(`${value} points`)).toBeInTheDocument();
    for (const [name, count] of totals) {
      const birds = `${String(count)} ${count === 1 ? 'bird' : 'birds'}`;
      expect(screen.getByRole('row', { name: `${name} ${birds} ${birds} 100%` })).toBeVisible();
    }
    expect(screen.queryByRole('region', { name: 'Species to review' })).not.toBeInTheDocument();
    expect(vi.mocked(recordSurvey).mock.lastCall).toMatchObject([
      { length: 5, shown: 5, score: Number(value), value: Number(value) },
    ]);
    const answers = vi.mocked(recordAttempt).mock.calls.map(([attempt]) => attempt);
    expect(answers).toHaveLength(5);
    for (const saved of answers) expect(saved).toMatchObject({ mode: 'survey-challenge' });

    await userEvent.click(screen.getByRole('button', { name: 'Home' }));
    expect(screen.getByRole('button', { name: 'Survey Challenge Mode' })).toHaveTextContent(value);
  });

  it('gives a badge for a perfect report, and counts surveys with every species right', async () => {
    await openSurvey();
    await userEvent.click(screen.getByRole('button', { name: 'Start the survey' }));
    await fileReport(await watch());
    expect(screen.getByText(/Badge earned/)).toHaveTextContent('Perfect report, 5 photos');
    expect(screen.queryByText(/Surveys in a row/)).not.toBeInTheDocument();

    // One bird too many of each species: no badge, but the streak goes on.
    await userEvent.click(screen.getByRole('button', { name: 'Survey again' }));
    const totals = await watch();
    await fileReport(new Map([...totals].map(([name, count]) => [name, count + 1])));
    expect(screen.queryByText(/Badge earned/)).not.toBeInTheDocument();
    expect(screen.getByText(/Surveys in a row with every species right/)).toHaveTextContent(/: 2$/);

    await userEvent.click(screen.getByRole('button', { name: 'Home' }));
    await userEvent.click(screen.getByRole('button', { name: 'Field journal' }));
    const surveys = screen.getByRole('region', { name: 'Survey Challenge Mode' });
    expect(surveys).toHaveTextContent('Perfect report, 5 photos: badge earned');
    expect(surveys).toHaveTextContent('Perfect report, 10 photos: not yet');
  });

  it('shows no badges and streaks when the player turned them off', async () => {
    await hideRewards();
    await userEvent.click(screen.getByRole('button', { name: 'Survey Challenge Mode' }));
    await userEvent.click(screen.getByRole('radio', { name: '5' }));
    for (const start of ['Start the survey', 'Survey again']) {
      await userEvent.click(screen.getByRole('button', { name: start }));
      await fileReport(await watch());
      expect(screen.queryByText(rewards)).not.toBeInTheDocument();
    }
    await userEvent.click(screen.getByRole('button', { name: 'Home' }));
    await userEvent.click(screen.getByRole('button', { name: 'Field journal' }));
    expect(screen.queryByText(rewards)).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Survey Challenge Mode' })).not.toBeInTheDocument();
  });

  it('takes typed names, drakes, and hens, and lists the species that were missed', async () => {
    await openSurvey();
    await userEvent.click(screen.getByRole('radio', { name: 'Type the names' }));
    await userEvent.click(screen.getByRole('checkbox', { name: /Count drakes and hens apart/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Start the survey' }));
    const totals = await watch();
    const isDuck = (name: string) => name !== 'American Coot';
    const [first = '', ...missed] = [...totals.keys()].sort(
      (a, b) => Number(isDuck(b)) - Number(isDuck(a)),
    );

    // A species that was not there, added by mistake.
    const box = () => screen.getByRole('textbox', { name: 'Species name' });
    await userEvent.type(box(), 'Mute Swan{Enter}');
    await userEvent.click(screen.getByRole('button', { name: 'Remove Mute Swan' }));
    await userEvent.type(box(), `${first}{Enter}`);
    expect(box()).toHaveValue('');
    expect(screen.queryByRole('textbox', { name: 'Mute Swan: Birds' })).not.toBeInTheDocument();
    for (let bird = 0; bird < (totals.get(first) ?? 0); bird++) {
      await userEvent.click(
        screen.getByRole('button', {
          name: `One more, ${first}: ${isDuck(first) ? 'drakes' : 'birds'}`,
        }),
      );
    }
    await userEvent.click(screen.getByRole('button', { name: 'File the report' }));

    expect(screen.getByRole('heading', { name: 'Your survey' })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: new RegExp(`^${first}.*100%$`) })).toBeVisible();
    const review = screen.getByRole('region', { name: 'Species to review' });
    for (const name of missed) expect(review).toHaveTextContent(name);
    expect(review).not.toHaveTextContent(first);
  });

  it('moves on by itself when the time for a photo is up, and can end early', async () => {
    await openSurvey();
    await userEvent.selectOptions(screen.getByLabelText('Time to see each photo'), '2 seconds');
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      fireEvent.click(screen.getByRole('button', { name: 'Start the survey' }));
      // The time starts when the photo shows.
      act(() => {
        vi.advanceTimersByTime(5000);
      });
      expect(screen.getByText('Photo 1 of 5')).toBeInTheDocument();
      fireEvent.load(surveyed());
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      expect(screen.getByText('Photo 2 of 5')).toBeInTheDocument();
      fireEvent.load(surveyed());
      fireEvent.click(screen.getByRole('button', { name: 'Report now' }));
    } finally {
      vi.useRealTimers();
    }
    expect(screen.getByText(/You saw 2 photos/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Quit' }));
    expect(screen.getByRole('button', { name: 'Start the survey' })).toBeInTheDocument();
    expect(recordAttempt).not.toHaveBeenCalled();
    expect(recordSurvey).not.toHaveBeenCalled();
  });

  it('skips photos that do not load', async () => {
    await openSurvey();
    await userEvent.click(screen.getByRole('button', { name: 'Start the survey' }));
    fireEvent.error(surveyed());
    await userEvent.click(screen.getByRole('button', { name: 'Skip this photo' }));
    expect(screen.getByText('Photo 2 of 5')).toBeInTheDocument();
    fireEvent.load(surveyed());
    await userEvent.click(screen.getByRole('button', { name: 'Report now' }));
    expect(screen.getByText(/You saw 1 photo\./)).toBeInTheDocument();
  });
});
