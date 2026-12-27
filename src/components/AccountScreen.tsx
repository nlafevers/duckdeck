import { useEffect, useId, useRef, useState } from 'react';
import type { Profile } from '../account/protocol';
import { readRecoveryCode } from '../account/recovery-code';
import { supportsPasskeys, troubleOf, type AccountTrouble } from '../account/service';
import type { AccountControl } from '../account/use-account';
import { describeSync, troubleTexts } from './account-texts';
import { AccountPrivacy } from './AccountPrivacy';
import { RecoveryCodePanel } from './RecoveryCodePanel';

interface CodeFormProps {
  busy: boolean;
  onEnter: (code: string) => void;
  onCancel: () => void;
}

function CodeForm({ busy, onEnter, onCancel }: CodeFormProps) {
  const id = useId();
  const [text, setText] = useState('');
  const [isWrong, setIsWrong] = useState(false);
  return (
    <form
      className="share__form"
      onSubmit={(event) => {
        event.preventDefault();
        const code = readRecoveryCode(text);
        setIsWrong(code === null);
        if (code) onEnter(code);
      }}
    >
      <label htmlFor={id}>Recovery code</label>
      <input
        id={id}
        className="typed__input"
        value={text}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="XXXX-XXXX-XXXX-XXXX-XXXX"
        aria-describedby={isWrong ? `${id}-problem` : undefined}
        onChange={(event) => {
          setText(event.target.value);
        }}
      />
      <button type="submit" className="button" disabled={busy}>
        Sign in
      </button>
      <button type="button" className="button button--quiet" onClick={onCancel}>
        Cancel
      </button>
      {isWrong && (
        <p id={`${id}-problem`} className="notice" role="alert">
          A recovery code has 20 letters and digits. Check it for typing mistakes.
        </p>
      )}
    </form>
  );
}

type Step = 'start' | 'agree' | 'code' | 'sign-out' | 'delete';

interface AccountScreenProps {
  control: AccountControl;
  /** What this device knows, for a new account. */
  profile: Profile;
  /** How many answers are on this device. */
  answerCount: number;
  onPrivacy: () => void;
  onDone: () => void;
}

/** Creating an account, signing in, and everything about the account (D-095 to D-097). */
export function AccountScreen({
  control,
  profile,
  answerCount,
  onPrivacy,
  onDone,
}: AccountScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState<Step>('start');
  const [newCode, setNewCode] = useState<string | null>(null);
  const [trouble, setTrouble] = useState<AccountTrouble | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    headingRef.current?.focus();
  }, [step, newCode]);
  const { account, state } = control;

  /** Runs one thing at a time, and says when it did not work. */
  function run(task: () => Promise<string | null>) {
    setBusy(true);
    setTrouble(null);
    setMessage('');
    task()
      .then((done) => {
        setMessage(done ?? '');
        setStep('start');
      })
      .catch((error: unknown) => {
        setTrouble(troubleOf(error));
      })
      .finally(() => {
        setBusy(false);
      });
  }

  function goTo(next: Step) {
    setTrouble(null);
    setMessage('');
    setStep(next);
  }

  const canUsePasskeys = supportsPasskeys();
  const answers = answerCount === 1 ? '1 answer' : `${String(answerCount)} answers`;

  function renderContent() {
    if (newCode !== null) {
      return (
        <RecoveryCodePanel
          code={newCode}
          onDone={() => {
            setNewCode(null);
          }}
        />
      );
    }
    if (account && state === 'agreement') {
      return (
        <section className="panel" aria-labelledby="account-agree">
          <h2 id="account-agree">The privacy note has changed</h2>
          <p>Nothing new is saved to your account until you agree. You can play on without it.</p>
          <AccountPrivacy />
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={() => {
              run(async () => {
                await control.agree();
                await control.syncNow(profile);
                return 'Thank you.';
              });
            }}
          >
            I agree
          </button>
        </section>
      );
    }
    if (account && step === 'sign-out') {
      return (
        <section className="panel" aria-labelledby="account-sign-out">
          <h2 id="account-sign-out">Sign out</h2>
          <p>
            Does someone else play on this device? Then delete your progress from it, or it becomes
            part of their account when they sign in. Your account keeps everything that is saved.
          </p>
          {state !== 'done' && (
            <p className="notice">
              Not all of your progress is saved to your account yet. What is not saved would be lost
              if you delete it here.
            </p>
          )}
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={() => {
              run(async () => {
                await control.signOut(false);
                return 'You are signed out. Your progress is still on this device.';
              });
            }}
          >
            Sign out and keep my progress here
          </button>
          <button
            type="button"
            className="button button--quiet"
            disabled={busy}
            onClick={() => {
              run(async () => {
                await control.signOut(true);
                return 'You are signed out, and your progress is deleted from this device.';
              });
            }}
          >
            Sign out and delete it from this device
          </button>
          <button
            type="button"
            className="link-button"
            onClick={() => {
              goTo('start');
            }}
          >
            Cancel
          </button>
        </section>
      );
    }
    if (account && step === 'delete') {
      return (
        <section className="panel" aria-labelledby="account-delete">
          <h2 id="account-delete">Delete your account</h2>
          <p>
            This deletes the account and everything in it. It cannot be undone. Progress that is on
            a device stays there.
          </p>
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={() => {
              run(async () => {
                await control.remove();
                return 'Your account is deleted. Your progress is still on this device.';
              });
            }}
          >
            Delete my account
          </button>
          <button
            type="button"
            className="button button--quiet"
            onClick={() => {
              goTo('start');
            }}
          >
            Keep it
          </button>
        </section>
      );
    }
    if (account) {
      return (
        <>
          <section className="panel" aria-labelledby="account-progress">
            <h2 id="account-progress">Player {account.number}</h2>
            <p>{describeSync(state)}</p>
            <button
              type="button"
              className="button"
              disabled={busy || state === 'syncing'}
              onClick={() => {
                run(async () => {
                  await control.syncNow(profile);
                  return null;
                });
              }}
            >
              Save now
            </button>
          </section>
          <section className="panel" aria-labelledby="account-keys">
            <h2 id="account-keys">Signing in</h2>
            <p>
              On another device, open “Account” and sign in with your passkey. Devices of the same
              brand often share it. Otherwise use your recovery code there, and then add a passkey.
            </p>
            <div className="actions">
              {canUsePasskeys && (
                <button
                  type="button"
                  className="button button--quiet"
                  disabled={busy}
                  onClick={() => {
                    run(async () => {
                      await control.addPasskey();
                      return 'This device has a passkey now.';
                    });
                  }}
                >
                  Add a passkey here
                </button>
              )}
              <button
                type="button"
                className="button button--quiet"
                disabled={busy}
                onClick={() => {
                  run(async () => {
                    setNewCode(await control.renewCode());
                    return null;
                  });
                }}
              >
                Get a new recovery code
              </button>
            </div>
            <p className="credits__note">A new code replaces the old one.</p>
          </section>
          <div className="actions">
            <button
              type="button"
              className="link-button"
              onClick={() => {
                goTo('sign-out');
              }}
            >
              Sign out
            </button>
            <button
              type="button"
              className="link-button"
              onClick={() => {
                goTo('delete');
              }}
            >
              Delete my account
            </button>
          </div>
        </>
      );
    }
    if (step === 'agree') {
      return (
        <section className="panel" aria-labelledby="account-agree">
          <h2 id="account-agree">Before you create an account</h2>
          <AccountPrivacy />
          <p>Your device will ask for your fingerprint, your face, or your screen lock.</p>
          <div className="actions">
            <button
              type="button"
              className="button"
              disabled={busy}
              onClick={() => {
                run(async () => {
                  setNewCode(await control.create(profile));
                  return null;
                });
              }}
            >
              I agree, create my account
            </button>
            <button
              type="button"
              className="button button--quiet"
              onClick={() => {
                goTo('start');
              }}
            >
              No, thanks
            </button>
          </div>
        </section>
      );
    }
    return (
      <>
        {state === 'unknown' && (
          <p className="notice" role="alert">
            You are no longer signed in on this device. Sign in again to save your progress.
          </p>
        )}
        <section className="panel" aria-labelledby="account-new">
          <h2 id="account-new">Save your progress</h2>
          <p>
            An account keeps your points, your field journal, and what you know, and brings them to
            your other devices. It is free, and you do not need a name, an email address, or a
            password. You can also play without one.
          </p>
          {canUsePasskeys ? (
            <button
              type="button"
              className="button"
              onClick={() => {
                goTo('agree');
              }}
            >
              Create an account
            </button>
          ) : (
            <p className="notice">
              This browser does not support passkeys, which new accounts need. Try another browser,
              or a newer device.
            </p>
          )}
        </section>
        <section className="panel" aria-labelledby="account-known">
          <h2 id="account-known">I have an account</h2>
          {answerCount > 0 && (
            <p>
              The {answers} on this device will become part of your account, as the privacy note
              says.
            </p>
          )}
          {step === 'code' ? (
            <CodeForm
              busy={busy}
              onEnter={(code) => {
                run(async () => {
                  await control.signInWithCode(code);
                  return null;
                });
              }}
              onCancel={() => {
                goTo('start');
              }}
            />
          ) : (
            <div className="actions">
              {canUsePasskeys && (
                <button
                  type="button"
                  className="button button--quiet"
                  disabled={busy}
                  onClick={() => {
                    run(async () => {
                      await control.signIn();
                      return null;
                    });
                  }}
                >
                  Sign in with a passkey
                </button>
              )}
              <button
                type="button"
                className="button button--quiet"
                onClick={() => {
                  goTo('code');
                }}
              >
                Use a recovery code
              </button>
            </div>
          )}
        </section>
        <button type="button" className="link-button" onClick={onPrivacy}>
          Read the privacy note
        </button>
      </>
    );
  }

  return (
    <main className="screen account">
      <h1 ref={headingRef} tabIndex={-1}>
        Account
      </h1>
      {renderContent()}
      <div role="status">{message !== '' && <p>{message}</p>}</div>
      {trouble && (
        <p className="notice" role="alert">
          {troubleTexts[trouble]}
        </p>
      )}
      {newCode === null && ['start', 'code'].includes(step) && (
        <button type="button" className="button button--quiet" onClick={onDone}>
          Done
        </button>
      )}
    </main>
  );
}
