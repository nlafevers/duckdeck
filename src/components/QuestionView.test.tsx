import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeDeck, makeForm, makeForms } from '../content/fixtures';
import type { Trait } from '../content/traits';
import type { Limits, SpeciesWay } from '../engine/difficulty';
import { toEngineCard, type DeckPhoto } from '../game/deck';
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
  /** Makes the bird one of two forms of its species. */
  form?: 'island' | 'coastal';
  streak?: number;
  limits?: Limits;
  /** The photo to show of the bird that the player named. */
  comparedWith?: DeckPhoto | null;
  /** Whether the photo joined the game not long ago. */
  isNew?: boolean;
  /** Whether the player learns the difference after a miss, as in Learning Mode. */
  teaches?: boolean;
}

/** Shows a question about a Mallard: an adult drake in breeding plumage. */
function show({
  way = 'typed',
  others = [],
  form,
  streak = 0,
  limits = { answerMs: null, photoMs: null },
  comparedWith = null,
  isNew = false,
  teaches = true,
}: ShowOptions = {}) {
  const card = source?.cards[0];
  if (!card || !entry) throw new Error('The deck is empty');
  const forms = makeForms(
    makeForm('island', { commonName: 'Island Mallard', shortName: 'Island' }),
    makeForm('coastal', { commonName: 'Coastal Mallard', shortName: 'Coastal' }),
  );
  const taxon = form ? { ...entry.taxon, ...forms } : entry.taxon;
  const photo = form ? { ...source.photo, tags: { ...source.photo.tags, form } } : source.photo;
  const choiceCount = way === 'unlike' ? 4 : 0;
  const estimate = { difficulty: 0, chance: 0.8 };
  const deckCard = {
    card: toEngineCard(card, photo, taxon),
    source: isNew ? { ...source, photo: { ...photo, isNew } } : source,
    taxon,
  };
  const planned = {
    parts: [
      { asked: { subject: 'species', way, limits } as const, choiceCount, ...estimate },
      ...others.map((subject) => ({
        asked: { subject, way: 'both', limits } as const,
        choiceCount: 2,
        ...estimate,
      })),
    ],
  };
  const taxa = deck.taxa.map((other) => (other === entry ? { ...other, taxon } : other));
  const onAnswer = vi.fn();
  render(
    <QuestionView
      question={createQuestion(planned, deckCard, { ...deck, taxa }, seededRandom(1))}
      names={collection}
      streak={streak}
      isLast={false}
      findComparison={teaches ? () => comparedWith : null}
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

it('says when a photo is new, because its difficulty is still a guess', () => {
  show({ isNew: true });
  expect(screen.getByText('New photo.').parentElement).toHaveTextContent(
    'New photo. We know the species, but not yet how hard it is to identify.',
  );
});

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
    // A Marsh Hen fits these letters too.
    await userEvent.type(nameBox(), 'ma');
    expect(suggestion()).not.toBeInTheDocument();
    await userEvent.type(nameBox(), 'l');
    expect(suggestion()).toHaveTextContent('Mallard');
    await userEvent.keyboard('{Enter}');
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(
      responding('mallard', { typed: 'mal', hints: ['suggestion'] }),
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

describe('a question about the form', () => {
  const ask = () => show({ way: 'unlike', others: ['form', 'age'], form: 'island' });
  const kind = () => screen.queryByRole('group', { name: 'Which kind of Mallard?' });

  it('comes after the right species, which cannot change any more', async () => {
    const onAnswer = ask();
    // Saying that the kind is next would narrow down the species.
    expect(screen.getByText('Then: age')).toBeInTheDocument();
    await pick('Mallard');
    expect(kind()).toBeInTheDocument();
    expect(screen.getByText(/, and that is right\./)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change' })).not.toBeInTheDocument();
    await pick('Island');
    await pick('Adult');
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(
      responding('mallard', { traits: { form: 'island', age: 'adult' } }),
      expect.any(Number),
    );
    expect(status()).toHaveTextContent('Correct! The answer is Mallard (Island, adult).');
  });

  it('gives credit for the species, and shows what tells the forms apart', async () => {
    ask();
    await pick('Mallard');
    await pick('Coastal');
    await pick('Adult');
    expect(status()).toHaveTextContent(
      'Partly right. The answer is Mallard (Island, adult). You said Mallard (Coastal, adult). +',
    );
    const marks = within(screen.getByRole('region', { name: 'Field marks' }));
    expect(marks.getByText('A field mark of island.')).toBeInTheDocument();
    expect(marks.getByText('A field mark of coastal.')).toBeInTheDocument();
  });

  it('is left out after another species', async () => {
    const onAnswer = ask();
    const [wrong] = within(screen.getByRole('group', { name: 'Choices' }))
      .getAllByRole('button')
      .filter(({ textContent }) => textContent !== 'Mallard');
    if (!wrong) throw new Error('There is no wrong answer');
    await userEvent.click(wrong);
    expect(kind()).not.toBeInTheDocument();
    await pick('Adult');
    expect(onAnswer).toHaveBeenCalledOnce();
    expect(status()).toHaveTextContent('The answer is Mallard (Island, adult).');
  });
});

describe('after a miss', () => {
  const woodDuck = deck.photos.find(({ photo }) => photo.taxon === 'wood-duck') ?? null;

  it('compares the bird that the player named with the right one', async () => {
    show({ comparedWith: woodDuck });
    await userEvent.type(nameBox(), 'wood duck{Enter}');
    const answer = within(screen.getByRole('article', { name: 'The answer: Mallard' }));
    expect(answer.getByAltText('Mallard')).toHaveAttribute('src', source?.photo.imageUrl);
    expect(answer.getByText('A field mark.')).toBeInTheDocument();
    const chosen = within(screen.getByRole('article', { name: 'You said: Wood Duck' }));
    expect(chosen.getByAltText('Wood Duck')).toHaveAttribute('src', woodDuck?.photo.imageUrl);
    expect(chosen.getByRole('link', { name: 'Original photo' })).toBeInTheDocument();
    expect(chosen.getByText(/white teardrop around the eye/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next card' })).toHaveFocus();
  });

  it('still shows the field marks of a bird that no pack has a photo of', async () => {
    show();
    await userEvent.type(nameBox(), 'king eider{Enter}');
    const chosen = within(screen.getByRole('article', { name: 'You said: King Eider' }));
    expect(chosen.getByText('No photo to show')).toBeInTheDocument();
    expect(chosen.getAllByRole('listitem').length).toBeGreaterThan(1);
  });

  it('shows what to look for when the player named no other bird', async () => {
    show({ way: 'unlike', others: ['sex'] });
    await pick('Mallard');
    await pick('Hen');
    const marks = within(screen.getByRole('region', { name: 'Field marks' }));
    expect(marks.getByText('A field mark.')).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });

  it('only names the bird in a challenge', async () => {
    const onAnswer = show({ comparedWith: woodDuck, teaches: false });
    await userEvent.type(nameBox(), 'wood duck{Enter}');
    expect(screen.getByRole('status')).toHaveTextContent('The answer is');
    expect(screen.getByRole('status')).toHaveTextContent('You said');
    expect(screen.getByAltText('Mallard')).toHaveAttribute('src', source?.photo.imageUrl);
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Field marks' })).not.toBeInTheDocument();
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ comparedWith: null }),
      expect.any(Number),
    );
  });
});

describe('a time limit', () => {
  const timer = { answerMs: 10_000, photoMs: null };
  const flush = { answerMs: null, photoMs: 2_000 };

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function wait(seconds: number) {
    act(() => {
      vi.advanceTimersByTime(seconds * 1000);
    });
  }

  it('ends the question, and keeps what the player has answered so far', () => {
    const onAnswer = show({ way: 'unlike', others: ['sex', 'age'], limits: timer });
    expect(screen.getByRole('timer')).toHaveTextContent('10');
    fireEvent.click(screen.getByRole('button', { name: 'Mallard' }));
    fireEvent.click(screen.getByRole('button', { name: 'Drake' }));
    wait(9);
    expect(screen.getByRole('timer')).toHaveTextContent('1');
    expect(onAnswer).not.toHaveBeenCalled();
    wait(1);
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(
      responding('mallard', { traits: { sex: 'drake' } }),
      expect.any(Number),
    );
    expect(status()).toHaveTextContent('Time is up. The answer is Mallard (drake, adult).');
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  });

  it('stops when the player answers in time', () => {
    const onAnswer = show({ way: 'unlike', limits: timer });
    fireEvent.click(screen.getByRole('button', { name: 'Mallard' }));
    wait(20);
    expect(onAnswer).toHaveBeenCalledOnce();
    expect(status()).toHaveTextContent('Correct!');
  });

  it('hides the photo after a flush, until the player answers', () => {
    show({ way: 'unlike', limits: flush });
    wait(1.9);
    expect(screen.getByAltText('The bird to identify')).toBeInTheDocument();
    wait(0.2);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('The bird is gone.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mallard' }));
    expect(screen.getByAltText('Mallard')).toBeInTheDocument();
  });
});
