import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { makeAttempt, makePlayableManifest } from './content/fixtures';
import type { Attempt } from './game/attempt';
import { listAttempts, recordAttempt } from './storage/attempt-log';

vi.mock('./storage/attempt-log', () => ({ listAttempts: vi.fn(), recordAttempt: vi.fn() }));

const manifest = makePlayableManifest();
const names = new Map(manifest.taxa.map(({ id, commonName }) => [id, commonName]));

beforeEach(() => {
  vi.mocked(listAttempts).mockResolvedValue([]);
  vi.mocked(recordAttempt).mockResolvedValue();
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

async function startRound() {
  render(<App />);
  await userEvent.click(await screen.findByRole('button', { name: 'Start round' }));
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
  const choice = choices().find((button) => (button.textContent === right) === correctly);
  if (!choice) throw new Error('No such choice');
  await userEvent.click(choice);
  return right;
}

async function playRound(isRight: (card: number) => boolean): Promise<string[]> {
  const missed: string[] = [];
  for (let card = 1; card <= 10; card++) {
    expect(screen.getByText(`Card ${String(card)} of 10`)).toBeInTheDocument();
    const name = await answer(isRight(card));
    if (!isRight(card)) missed.push(name);
    await userEvent.click(
      screen.getByRole('button', { name: card === 10 ? 'See results' : 'Next card' }),
    );
  }
  return missed;
}

describe('home screen', () => {
  it('shows the name, and warns that labels are unverified', async () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'DuckDeck' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Loading…' })).toBeDisabled();
    expect(await screen.findByRole('button', { name: 'Start round' })).toBeEnabled();
    expect(screen.getByText(/not been checked by an expert/)).toBeInTheDocument();
  });

  it('lets the player try again when the pack does not load', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError('Failed to fetch'));
    render(<App />);
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: 'Start round' })).toBeEnabled();
  });
});

describe('playing a round', () => {
  it('says so when the answer is right', async () => {
    await startRound();
    const name = await answer(true);
    expect(screen.getByRole('status')).toHaveTextContent(`Correct! The answer is ${name}.`);
    expect(screen.getByText('Score: 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next card' })).toHaveFocus();
  });

  it('names the right answer when the answer is wrong', async () => {
    await startRound();
    const name = await answer(false);
    expect(screen.getByRole('status')).toHaveTextContent(`Not quite. The answer is ${name}.`);
    expect(screen.getByText('Score: 0')).toBeInTheDocument();
    for (const choice of choices()) expect(choice).toBeDisabled();
  });

  it('waits for the photo before accepting an answer', async () => {
    await startRound();
    for (const choice of choices()) expect(choice).toBeDisabled();
    fireEvent.load(photo());
    for (const choice of choices()) expect(choice).toBeEnabled();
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
    expect(screen.getByRole('button', { name: 'Start round' })).toBeInTheDocument();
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
    expect(saved.filter(({ correct }) => correct)).toHaveLength(7);

    await userEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(screen.getByText('Card 1 of 10')).toBeInTheDocument();
    expect(screen.getByText('Score: 0')).toBeInTheDocument();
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
    expect(screen.getByText('West')).toBeInTheDocument();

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
    expect(screen.getByRole('button', { name: 'Start round' })).toBeDisabled();
    expect(screen.getByText(/too few birds/)).toBeInTheDocument();
  });
});

describe('adapting to the player', () => {
  it('brings a missed card back in the next round', async () => {
    await startRound();
    await playRound((card) => card !== 5);
    const missed = vi.mocked(recordAttempt).mock.calls.find(([attempt]) => !attempt.correct)?.[0];

    await userEvent.click(screen.getByRole('button', { name: 'Play again' }));
    await playRound(() => true);
    const second = vi
      .mocked(recordAttempt)
      .mock.calls.slice(10)
      .map(([attempt]) => attempt.card);
    expect(second).toHaveLength(10);
    expect(second).toContain(missed?.card);
  });

  it('starts from the saved answers', async () => {
    const { cards, photos } = manifest;
    const [card] = cards;
    const taxon = photos.find(({ id }) => id === card?.photo)?.taxon;
    if (!card || !taxon) throw new Error('The fixture has no cards');
    const missed: Attempt = {
      formatVersion: 1,
      id: crypto.randomUUID(),
      round: crypto.randomUUID(),
      mode: 'standard',
      level: 1,
      pack: 'test-pack',
      packVersion: '0.1.0',
      card: card.id,
      taxon,
      choices: [taxon, 'coot'],
      answer: 'coot',
      correct: false,
      answeredAt: '2026-01-01T12:00:00.000Z',
      responseMs: 1000,
    };
    vi.mocked(listAttempts).mockResolvedValue([missed]);
    await startRound();
    await playRound(() => true);
    const played = vi.mocked(recordAttempt).mock.calls.map(([attempt]) => attempt.card);
    expect(played).toContain(card.id);
  });

  it('can be played when the saved answers cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(listAttempts).mockRejectedValue(new DOMException('No storage', 'SecurityError'));
    await startRound();
    await playRound(() => true);
    expect(screen.getByText('10 of 10 correct')).toBeInTheDocument();
  });
});

describe('levels and rewards', () => {
  /** Answers at Level 1, right about every species in turn. */
  function rightAnswers(count: number): Attempt[] {
    return Array.from({ length: count }, (_, index) => {
      const card = manifest.cards[index % manifest.cards.length];
      const taxon = manifest.photos.find(({ id }) => id === card?.photo)?.taxon;
      if (!card || !taxon) throw new Error('The fixture has no cards');
      const answeredAt = new Date(Date.now() - (count - index) * 1000).toISOString();
      return makeAttempt({ card: card.id, taxon, answer: taxon, choices: [taxon], answeredAt });
    });
  }

  function levelPicker() {
    return screen.findByRole('combobox', { name: 'Level' });
  }

  it('starts at Level 1 with the other levels locked', async () => {
    render(<App />);
    expect(await levelPicker()).toHaveValue('1');
    expect(screen.getByRole('option', { name: '2: Hens & drakes (locked)' })).toBeDisabled();
    expect(screen.getByText('Your skill is 1000. Level 2 unlocks at 1150.')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Progress to Level 2' })).toBeInTheDocument();
  });

  it('unlocks Level 2 at the end of a round, and lets the player go back to Level 1', async () => {
    vi.mocked(listAttempts).mockResolvedValue(rightAnswers(18));
    await startRound();
    await playRound(() => true);
    expect(screen.getByText(/Level 2 unlocked/)).toHaveTextContent('Hens & drakes');
    expect(screen.getByText('+100 XP · 1-day streak')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Home' }));
    expect(await levelPicker()).toHaveValue('2');
    expect(screen.getByText('280 XP · 1-day streak')).toBeInTheDocument();
    await userEvent.selectOptions(await levelPicker(), '1');
    await userEvent.click(screen.getByRole('button', { name: 'Start round' }));
    expect(screen.getByText('Level 1')).toBeInTheDocument();

    cleanup();
    render(<App />);
    expect(await levelPicker()).toHaveValue('1');
  });

  it('shows species streaks after an answer, in the summary, and in the journal', async () => {
    const coot = manifest.photos.find(({ taxon }) => taxon === 'coot');
    const card = manifest.cards.find(({ photo }) => photo === coot?.id);
    if (!card) throw new Error('The fixture has no coot');
    vi.mocked(listAttempts).mockResolvedValue(
      Array.from({ length: 7 }, () =>
        makeAttempt({ card: card.id, taxon: 'coot', answer: 'coot', choices: ['coot'] }),
      ),
    );
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Field journal' }));
    const rails = screen.getByRole('region', { name: 'Rails and coots' });
    expect(rails).toHaveTextContent('7 in a row · 1 of 9');
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));

    await userEvent.click(screen.getByRole('button', { name: 'Start round' }));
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
