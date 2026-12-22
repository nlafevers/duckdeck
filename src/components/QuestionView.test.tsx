import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeDeck } from '../content/fixtures';
import { answerRules, type AnswerType, type QuestionType } from '../game/difficulty';
import { createQuestion } from '../game/question';
import { seededRandom } from '../game/random';
import { QuestionView } from './QuestionView';

const deck = makeDeck();
const [source] = deck.photos;
const [entry] = deck.taxa;

/** Shows a question about a Mallard: an adult drake in breeding plumage. */
function show({
  type = 'species',
  answer = 'timed',
  streak = 0,
}: { type?: QuestionType; answer?: AnswerType; streak?: number } = {}) {
  const card = source?.cards[0];
  const rules = answerRules.find((rule) => rule.type === answer);
  if (!card || !entry || !rules) throw new Error('The deck is empty');
  const about = { source, taxon: entry.taxon };
  const onAnswer = vi.fn();
  render(
    <QuestionView
      question={createQuestion(card, about, type, rules, 1000, deck, seededRandom(1))}
      streak={streak}
      isLast={false}
      onAnswer={onAnswer}
      onNext={vi.fn()}
    />,
  );
  return onAnswer;
}

/** The saved part of an answer: the species' ID, or null, and the traits. */
function answered(id: string | null, traits = {}) {
  const answer = id === null ? null : (expect.objectContaining({ id }) as unknown);
  return expect.objectContaining({ answer, traits }) as unknown;
}

function showPhoto() {
  fireEvent.load(screen.getByAltText('The bird to identify'));
}

function nameBox() {
  return screen.getByRole('textbox', { name: 'Species name' });
}

/** Moves the fake clock. */
function wait(seconds: number) {
  act(() => {
    vi.advanceTimersByTime(seconds * 1000);
  });
}

afterEach(() => {
  vi.useRealTimers();
});

describe('a typed question', () => {
  it('waits for the photo', () => {
    show();
    expect(nameBox()).toBeDisabled();
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
    showPhoto();
    expect(nameBox()).toBeEnabled();
    expect(screen.getByRole('timer')).toHaveTextContent('30');
  });

  it('takes the species that the player picks from the matching names', async () => {
    const onAnswer = show();
    showPhoto();
    await userEvent.type(nameBox(), 'duck');
    expect(screen.getByRole('button', { name: 'Ruddy Duck' })).toBeInTheDocument();
    expect(onAnswer).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Wood Duck' }));
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(answered('wood-duck'), expect.any(Number));
    expect(screen.getByRole('status')).toHaveTextContent(
      'Not quite. The answer is Mallard. You chose Wood Duck.',
    );
  });

  it('takes the only match when the player presses Enter, but not one of several', async () => {
    const onAnswer = show();
    showPhoto();
    await userEvent.type(nameBox(), 'duck{Enter}');
    expect(onAnswer).not.toHaveBeenCalled();
    await userEvent.clear(nameBox());
    await userEvent.type(nameBox(), 'mal{Enter}');
    expect(onAnswer).toHaveBeenCalledOnce();
    expect(screen.getByRole('status')).toHaveTextContent('Correct! The answer is Mallard.');
  });

  it('celebrates five right answers in a row for a species', async () => {
    show({ streak: 5 });
    showPhoto();
    await userEvent.type(nameBox(), 'mal{Enter}');
    expect(screen.getByRole('status')).toHaveTextContent('Species streak: 5 in a row!');
  });

  it('says when no species matches, and lets the player give up', async () => {
    const onAnswer = show();
    showPhoto();
    await userEvent.type(nameBox(), 'penguin');
    expect(screen.getByText(/No species matches/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'I don’t know' }));
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(answered(null), expect.any(Number));
    expect(screen.getByRole('status')).toHaveTextContent('Not this time. The answer is Mallard.');
  });

  it('counts as missed when the time runs out', () => {
    vi.useFakeTimers();
    const onAnswer = show();
    showPhoto();
    wait(10);
    expect(screen.getByRole('timer')).toHaveTextContent('20');
    wait(20);
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(answered(null), 30_000);
    expect(screen.getByRole('status')).toHaveTextContent('Time is up. The answer is Mallard.');
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  });

  it('stops the clock after an answer', async () => {
    const onAnswer = show();
    showPhoto();
    await userEvent.type(nameBox(), 'mal{Enter}');
    vi.useFakeTimers();
    wait(60);
    expect(onAnswer).toHaveBeenCalledOnce();
  });
});

describe('a question about traits', () => {
  function pick(name: string) {
    return userEvent.click(screen.getByRole('button', { name }));
  }

  it('asks for the species first, and says what comes next', async () => {
    const onAnswer = show({ type: 'species-sex', answer: 'unlike' });
    showPhoto();
    expect(screen.getByText('Then: sex')).toBeInTheDocument();
    await pick('Mallard');
    expect(onAnswer).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.getByRole('heading', { name: 'What else can you tell?' })).toHaveFocus();
    await pick('Drake');
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(
      answered('mallard', { sex: 'drake' }),
      expect.any(Number),
    );
    expect(screen.getByRole('status')).toHaveTextContent('Correct! The answer is Mallard (drake).');
  });

  it('takes several answers, which can change until the last one', async () => {
    const onAnswer = show({ type: 'full', answer: 'unlike' });
    showPhoto();
    await pick('Mallard');
    await pick('Drake');
    await pick('Hen');
    await pick('Adult');
    expect(screen.getByRole('button', { name: 'Hen' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Drake' })).toHaveAttribute('aria-pressed', 'false');
    expect(onAnswer).not.toHaveBeenCalled();
    await pick('No');
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(
      answered('mallard', { sex: 'hen', age: 'adult', eclipse: 'no' }),
      expect.any(Number),
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      'Right species, but not quite. The answer is Mallard (drake, adult, not in eclipse plumage). ' +
        'You chose Mallard (hen, adult, not in eclipse plumage).',
    );
  });

  it('lets the player change the species before the last answer', async () => {
    const onAnswer = show({ type: 'species-sex', answer: 'typed' });
    showPhoto();
    await userEvent.type(nameBox(), 'wood{Enter}');
    expect(screen.getByText('Wood Duck')).toBeInTheDocument();
    await pick('Change');
    await userEvent.type(nameBox(), 'mal{Enter}');
    await pick('Drake');
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(
      answered('mallard', { sex: 'drake' }),
      expect.any(Number),
    );
  });

  it('keeps the species when the time runs out', () => {
    vi.useFakeTimers();
    const onAnswer = show({ type: 'species-sex' });
    showPhoto();
    fireEvent.change(nameBox(), { target: { value: 'mal' } });
    fireEvent.click(screen.getByRole('button', { name: 'Mallard' }));
    wait(39);
    expect(onAnswer).not.toHaveBeenCalled();
    wait(1);
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(answered('mallard'), 40_000);
    expect(screen.getByRole('status')).toHaveTextContent('Time is up.');
  });

  it('skips the traits when the player gives up', async () => {
    const onAnswer = show({ type: 'full' });
    showPhoto();
    await pick('I don’t know');
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(answered(null), expect.any(Number));
  });
});
