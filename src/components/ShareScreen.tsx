import { useEffect, useId, useRef, useState } from 'react';
import type { StartingLevel } from '../engine/player';
import { nameAnswerFile, writeAnswerFile } from '../game/answer-file';
import type { Attempt } from '../game/attempt';
import { readTesterCode } from '../game/tester-code';
import { shareTextFile, type ShareResult } from '../sharing/share-file';

interface CodeFormProps {
  onEnter: (code: string) => void;
}

function CodeForm({ onEnter }: CodeFormProps) {
  const id = useId();
  const [text, setText] = useState('');
  const [isWrong, setIsWrong] = useState(false);
  return (
    <form
      className="share__form"
      onSubmit={(event) => {
        event.preventDefault();
        const code = readTesterCode(text);
        setIsWrong(code === null);
        if (code) onEnter(code);
      }}
    >
      <label htmlFor={id}>Tester code</label>
      <input
        id={id}
        className="typed__input"
        value={text}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="XXXX-XXXX"
        aria-describedby={isWrong ? `${id}-problem` : undefined}
        onChange={(event) => {
          setText(event.target.value);
        }}
      />
      <button type="submit" className="button">
        Use this code
      </button>
      {isWrong && (
        <p id={`${id}-problem`} className="notice" role="alert">
          That is not a tester code. Check it for typing mistakes.
        </p>
      )}
    </form>
  );
}

const results: Record<ShareResult, string> = {
  shared: 'Thank you! Your answers are on their way with the app that you chose.',
  saved: 'The file is saved with your downloads. Send it to the person who invited you. Thank you!',
  canceled: 'Nothing was sent.',
};

interface ShareScreenProps {
  attempts: readonly Attempt[];
  startingLevel: StartingLevel | null;
  /** Null until the player enters one. */
  code: string | null;
  saveFailed: boolean;
  onCodeChange: (code: string) => void;
  onDone: () => void;
}

/** Lets beta testers send their answers to the person who invited them (D-064). */
export function ShareScreen({
  attempts,
  startingLevel,
  code,
  saveFailed,
  onCodeChange,
  onDone,
}: ShareScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  const [isChanging, setIsChanging] = useState(code === null);
  const [result, setResult] = useState<ShareResult | null>(null);

  async function share(tester: string) {
    const text = writeAnswerFile(attempts, { tester, startingLevel });
    setResult(await shareTextFile(nameAnswerFile(tester), text));
  }

  return (
    <main className="screen share">
      <h1 ref={headingRef} tabIndex={-1}>
        Share your answers
      </h1>
      <p>
        For beta testers. Your answers show how hard each photo and question really is, and which
        photos may have the wrong name.
      </p>

      <section className="panel" aria-labelledby="share-code">
        <h2 id="share-code">Your code</h2>
        {isChanging || code === null ? (
          <>
            <p>
              Enter the code that you got with your invitation. Use the same code on all of your
              devices, and again after you clear your browser’s data.
            </p>
            <CodeForm
              onEnter={(entered) => {
                onCodeChange(entered);
                setIsChanging(false);
                setResult(null);
              }}
            />
          </>
        ) : (
          <>
            <p>
              <strong>{code}</strong>
            </p>
            <button
              type="button"
              className="button button--quiet"
              onClick={() => {
                setIsChanging(true);
              }}
            >
              Change the code
            </button>
          </>
        )}
        {saveFailed && (
          <p className="notice" role="alert">
            The code could not be saved on this device. It lasts until you close DuckDeck.
          </p>
        )}
      </section>

      {code !== null && !isChanging && (
        <section className="panel" aria-labelledby="share-file">
          <h2 id="share-file">Your answer file</h2>
          <p>The file holds:</p>
          <ul className="share__contents">
            <li>your tester code, and how well you said you know ducks</li>
            <li>
              every answer you gave: the photo, the question, what you chose, when, and how long it
              took
            </li>
            <li>the kind of round and its time limits, and your version of DuckDeck</li>
          </ul>
          <p>
            It does not hold your name, your location, or the exact words you typed. The person you
            send it to can see who it comes from.
          </p>
          <p>
            <strong>Who gets it:</strong> only the person you send it to. They use it to work out
            how hard photos and questions are, and to find wrong names. DuckDeck then uses the
            results for everyone, but never shows who answered what.
          </p>
          <p>DuckDeck does not send anything by itself. You choose when to share, and with whom.</p>
          <button
            type="button"
            className="button"
            disabled={attempts.length === 0}
            onClick={() => {
              share(code).catch(console.error);
            }}
          >
            {attempts.length === 1 ? 'Share 1 answer' : `Share ${String(attempts.length)} answers`}
          </button>
          {attempts.length === 0 && <p>Play a round first. There are no answers yet.</p>}
          <p role="status">{result && results[result]}</p>
        </section>
      )}

      <button type="button" className="button button--quiet" onClick={onDone}>
        Done
      </button>
    </main>
  );
}
