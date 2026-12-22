import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeDeck } from '../content/fixtures';
import type { Trait } from '../content/traits';
import type { SpeciesWay } from '../engine/difficulty';
import { toEngineCard } from '../game/deck';
import { createQuestion } from '../game/question';
import { seededRandom } from '../game/random';
import { collection } from '../packs/collection';
import { QuestionView } from './QuestionView';

const deck = makeDeck();
const [source] = deck.photos;
const [entry] = deck.taxa;

interface ShowOptions {
  way?: SpeciesWay;
  others?: Trait[];
  streak?: number;
}

/** Shows a question about a Mallard: an adult drake in breeding plumage. */
function show({ way = 'typed', others = [], streak = 0 }: ShowOptions = {}) {
  const card = source?.cards[0];
  if (!card || !entry) throw new Error('The deck is empty');
  const { taxon } = entry;
  const choiceCount = way === 'unlike' ? 4 : 0;
  const estimate = { difficulty: 0, chance: 0.8 };
  const planned = {
    card: toEngineCard(card, source.photo, taxon),
    parts: [
      { asked: { subject: 'species', way, time: 'free' } as const, choiceCount, ...estimate },
      ...others.map((subject) => ({
        asked: { subject, way: 'both', time: 'free' } as const,
        choiceCount: 2,
        ...estimate,
      })),
    ],
    reason: 'practice' as const,
  };
  const onAnswer = vi.fn();
  render(
    <QuestionView
      question={createQuestion(planned, { source, taxon }, deck, seededRandom(1))}
      names={collection}
      streak={streak}
      isLast={false}
      onAnswer={onAnswer}
      onNext={vi.fn()}
    />,
  );
  fireEvent.load(screen.getByAltText('The bird to identify'));
  return onAnswer;
}

/** What is saved of an answer: the species' ID, or null, and the rest. */
function responding(id: string | null, response: object = {}) {
  const species = id === null ? null : (expect.objectContaining({ id }) as unknown);
  return expect.objectContaining({
    response: expect.objectContaining({ species, ...response }) as unknown,
  }) as unknown;
}

function nameBox() {
  return screen.getByRole('textbox', { name: 'Species name' });
}

function pick(name: string) {
  return userEvent.click(screen.getByRole('button', { name }));
}

const status = () => screen.getByRole('status');

describe('a typed question', () => {
  it('takes a name when the player presses Enter or the button', async () => {
    const onAnswer = show();
    expect(screen.getByRole('button', { name: 'Answer' })).toBeDisabled();
    await userEvent.type(nameBox(), 'mallard');
    await pick('Answer');
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(
      responding('mallard', { typed: 'mallard', hints: [] }),
      expect.any(Number),
    );
    expect(status()).toHaveTextContent(/^Correct! The answer is Mallard\. \+[\d.]+ points$/);
  });

  it('counts a misspelled name, and shows the correct one', async () => {
    const onAnswer = show();
    await userEvent.type(nameBox(), 'Malard{Enter}');
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(
      responding('mallard', { typed: 'Malard' }),
      expect.any(Number),
    );
    expect(status()).toHaveTextContent('Correct!');
    expect(status()).toHaveTextContent('You typed “Malard”. The correct name is Mallard.');
  });

  it('counts a name that hunters use, and shows the standard one', async () => {
    show();
    await userEvent.type(nameBox(), 'greenhead{Enter}');
    expect(status()).toHaveTextContent('Correct!');
    expect(status()).toHaveTextContent('“greenhead” is another name for Mallard.');
  });

  it('asks which bird the player means when a name fits several', async () => {
    const onAnswer = show();
    await userEvent.type(nameBox(), 'teal{Enter}');
    expect(onAnswer).not.toHaveBeenCalled();
    expect(screen.getByText(/More than one bird fits “teal”/)).toBeInTheDocument();
    const options = within(screen.getByRole('group', { name: 'Which bird' }));
    expect(options.getAllByRole('button').map(({ textContent }) => textContent)).toEqual([
      'Blue-winged Teal',
      'Cinnamon Teal',
      'Green-winged Teal',
    ]);
    await pick('Cinnamon Teal');
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(
      responding('cinnamon-teal', { typed: 'teal', hints: ['which-one'] }),
      expect.any(Number),
    );
    expect(status()).toHaveTextContent('Not quite. The answer is Mallard. You said Cinnamon Teal.');
  });

  it('asks again when no bird fits, or too many', async () => {
    const onAnswer = show();
    await userEvent.type(nameBox(), 'penguin{Enter}');
    expect(screen.getByText(/No bird fits “penguin”/)).toBeInTheDocument();
    await userEvent.clear(nameBox());
    await userEvent.type(nameBox(), 'duck{Enter}');
    expect(screen.getByText(/Many birds fit “duck”/)).toBeInTheDocument();
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it('suggests a name only when the player wants that, and the letters fit one bird', async () => {
    const onAnswer = show({ way: 'typed-with-suggestions' });
    const suggestion = () => screen.queryByRole('group', { name: 'Suggested name' });
    await userEvent.type(nameBox(), 'm');
    expect(suggestion()).not.toBeInTheDocument();
    await userEvent.type(nameBox(), 'a');
    expect(suggestion()).toHaveTextContent('Mallard');
    await userEvent.keyboard('{Enter}');
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(
      responding('mallard', { typed: 'ma', hints: ['suggestion'] }),
      expect.any(Number),
    );
  });

  it('suggests nothing otherwise', async () => {
    show();
    await userEvent.type(nameBox(), 'mal');
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  it('celebrates five right answers in a row for a species', async () => {
    show({ streak: 5 });
    await userEvent.type(nameBox(), 'mallard{Enter}');
    expect(status()).toHaveTextContent('Species streak: 5 in a row!');
  });
});

describe('"I don\'t know"', () => {
  it('shows the bird and its name, and earns what a blind guess would', async () => {
    const onAnswer = show({ way: 'unlike' });
    await pick('I don’t know');
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(responding(null), expect.any(Number));
    // This card is worth 1.1 points, and there are four choices.
    expect(status()).toHaveTextContent(/^Now you know\. The answer is Mallard\. \+0\.3 points$/);
    expect(screen.getByAltText('Mallard')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'I don’t know' })).not.toBeInTheDocument();
  });

  it('earns nothing when there was nothing to guess from', async () => {
    show();
    await pick('I don’t know');
    expect(status()).toHaveTextContent(/^Now you know\. The answer is Mallard\.$/);
  });

  it('leaves the rest of the question to answer', async () => {
    const onAnswer = show({ others: ['sex', 'age'] });
    await pick('I don’t know');
    expect(onAnswer).not.toHaveBeenCalled();
    await pick('Drake');
    await pick('I don’t know the rest');
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(
      responding(null, { traits: { sex: 'drake' } }),
      expect.any(Number),
    );
    expect(status()).toHaveTextContent(
      'Partly right. The answer is Mallard (drake, adult). You said drake.',
    );
  });
});

describe('a question about traits', () => {
  it('asks for the species first, and says what comes next', async () => {
    const onAnswer = show({ way: 'unlike', others: ['sex'] });
    expect(screen.getByText('Then: sex')).toBeInTheDocument();
    await pick('Mallard');
    expect(onAnswer).not.toHaveBeenCalled();
    expect(status()).toBeEmptyDOMElement();
    expect(screen.getByRole('heading', { name: 'What else can you tell?' })).toHaveFocus();
    await pick('Drake');
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(
      responding('mallard', { traits: { sex: 'drake' } }),
      expect.any(Number),
    );
    expect(status()).toHaveTextContent('Correct! The answer is Mallard (drake).');
  });

  it('takes several answers, which can change until the last one', async () => {
    const onAnswer = show({ way: 'unlike', others: ['sex', 'age', 'eclipse'] });
    await pick('Mallard');
    await pick('Drake');
    await pick('Hen');
    await pick('Adult');
    expect(screen.getByRole('button', { name: 'Hen' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Drake' })).toHaveAttribute('aria-pressed', 'false');
    expect(onAnswer).not.toHaveBeenCalled();
    await pick('No');
    expect(onAnswer).toHaveBeenCalledOnce();
    expect(status()).toHaveTextContent(
      'Partly right. The answer is Mallard (drake, adult, not in eclipse plumage). ' +
        'You said Mallard (hen, adult, not in eclipse plumage). +',
    );
  });

  it('lets the player change the species before the last answer', async () => {
    const onAnswer = show({ others: ['sex'] });
    await userEvent.type(nameBox(), 'wood duck{Enter}');
    expect(screen.getByText('Wood Duck')).toBeInTheDocument();
    await pick('Change');
    await userEvent.type(nameBox(), 'mallard{Enter}');
    await pick('Drake');
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(
      responding('mallard', { traits: { sex: 'drake' } }),
      expect.any(Number),
    );
  });
});
