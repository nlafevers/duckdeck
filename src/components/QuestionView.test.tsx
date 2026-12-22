import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeDeck } from '../content/fixtures';
import { answerTypeOf } from '../game/level';
import { createQuestion } from '../game/question';
import { seededRandom } from '../game/random';
import { QuestionView } from './QuestionView';

const deck = makeDeck();
const [source] = deck.photos;
const [entry] = deck.taxa;
if (!source?.cards[0] || !entry) throw new Error('The deck is empty');
const expert = createQuestion(
  source.cards[0],
  source,
  entry.taxon,
  5,
  answerTypeOf(5),
  deck,
  seededRandom(1),
);

function show(streak = 0) {
  const onAnswer = vi.fn();
  render(
    <QuestionView
      question={expert}
      streak={streak}
      isLast={false}
      onAnswer={onAnswer}
      onNext={vi.fn()}
    />,
  );
  return onAnswer;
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
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ id: 'wood-duck' }),
      expect.any(Number),
    );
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
    show(5);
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
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(null, expect.any(Number));
    expect(screen.getByRole('status')).toHaveTextContent('Not this time. The answer is Mallard.');
  });

  it('counts as missed when the time runs out', () => {
    vi.useFakeTimers();
    const onAnswer = show();
    showPhoto();
    wait(10);
    expect(screen.getByRole('timer')).toHaveTextContent('20');
    wait(20);
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(null, 30_000);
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
