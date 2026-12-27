import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Profile } from '../account/protocol';
import { createRecoveryCode } from '../account/recovery-code';
import { AccountError, supportsPasskeys } from '../account/service';
import type * as service from '../account/service';
import type { AccountControl } from '../account/use-account';
import { AccountScreen } from './AccountScreen';

vi.mock('../account/service', async (original) => ({
  ...(await original<typeof service>()),
  supportsPasskeys: vi.fn(),
}));

const profile: Profile = {
  startingLevel: 'average',
  awards: { mastered: [], badges: [], lookAlikeGroups: [] },
};
const account = { session: 'secret', number: '1234ABCD', cursor: 0 };

function show(overrides: Partial<AccountControl> = {}, answerCount = 0) {
  const control: AccountControl = {
    account: null,
    state: 'waiting',
    syncNow: vi.fn(() => Promise.resolve()),
    create: vi.fn(() => Promise.resolve(createRecoveryCode())),
    signIn: vi.fn(() => Promise.resolve()),
    signInWithCode: vi.fn(() => Promise.resolve()),
    addPasskey: vi.fn(() => Promise.resolve()),
    renewCode: vi.fn(() => Promise.resolve(createRecoveryCode())),
    agree: vi.fn(() => Promise.resolve()),
    signOut: vi.fn(() => Promise.resolve()),
    remove: vi.fn(() => Promise.resolve()),
    ...overrides,
  };
  render(
    <AccountScreen
      control={control}
      profile={profile}
      answerCount={answerCount}
      onPrivacy={vi.fn()}
      onDone={vi.fn()}
    />,
  );
  return control;
}

function press(name: string | RegExp) {
  return userEvent.click(screen.getByRole('button', { name }));
}

beforeEach(() => {
  vi.mocked(supportsPasskeys).mockReturnValue(true);
});

describe('AccountScreen', () => {
  it('creates an account only after the player has seen what it keeps', async () => {
    const { create } = show();
    await press('Create an account');
    expect(create).not.toHaveBeenCalled();
    const note = screen.getByRole('region', { name: 'Before you create an account' });
    expect(note).toHaveTextContent('your answers, hunts, and surveys');
    expect(note).toHaveTextContent('What it does not keep: your name, your email address');
    expect(note).toHaveTextContent('nothing, unless you join the leaderboard');
    await press('I agree, create my account');
    expect(create).toHaveBeenCalledWith(profile);
    expect(screen.getByRole('region', { name: 'Your recovery code' })).toBeInTheDocument();
  });

  it('says what went wrong', async () => {
    show({ signIn: () => Promise.reject(new AccountError('unreachable')) });
    await press('Sign in with a passkey');
    expect(screen.getByRole('alert')).toHaveTextContent('could not reach your account');
  });

  it('finds typing mistakes in a recovery code before it asks the service', async () => {
    const { signInWithCode } = show();
    await press('Use a recovery code');
    await userEvent.type(screen.getByRole('textbox', { name: 'Recovery code' }), 'K7QF-2MXB');
    await press('Sign in');
    expect(screen.getByRole('alert')).toHaveTextContent('20 letters and digits');
    expect(signInWithCode).not.toHaveBeenCalled();
  });

  it('says that answers on this device become part of the account', () => {
    show({}, 34);
    expect(screen.getByRole('region', { name: 'I have an account' })).toHaveTextContent(
      'The 34 answers on this device will become part of your account',
    );
  });

  it('still opens an account with the code when the browser has no passkeys', () => {
    vi.mocked(supportsPasskeys).mockReturnValue(false);
    show();
    expect(screen.getByText(/does not support passkeys/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create an account' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Use a recovery code' })).toBeInTheDocument();
  });

  it('asks again when the privacy note has changed', async () => {
    const { agree, syncNow } = show({ account, state: 'agreement' });
    expect(screen.getByText(/Nothing new is saved to your account/)).toBeInTheDocument();
    await press('I agree');
    expect(agree).toHaveBeenCalled();
    expect(syncNow).toHaveBeenCalledWith(profile);
  });

  it('warns before it deletes progress that the account does not have', async () => {
    const { signOut } = show({ account, state: 'unreachable' });
    await press('Sign out');
    expect(screen.getByText(/What is not saved would be lost/)).toBeInTheDocument();
    await press('Sign out and keep my progress here');
    expect(signOut).toHaveBeenCalledWith(false);
  });

  it('asks before it deletes the account', async () => {
    const { remove } = show({ account, state: 'done' });
    await press('Delete my account');
    expect(remove).not.toHaveBeenCalled();
    await press('Keep it');
    await press('Delete my account');
    await press('Delete my account');
    expect(remove).toHaveBeenCalled();
  });
});
