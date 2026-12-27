import type { AccountTrouble } from '../account/service';
import type { SyncState } from '../account/use-account';

/** What went wrong, and what the player can do about it. */
export const troubleTexts: Record<AccountTrouble, string> = {
  unreachable: 'DuckDeck could not reach your account. Check your connection and try again.',
  busy: 'There is too much going on right now. Try again later. Your answers are safe on this device.',
  unknown: 'No account fits. Check the recovery code for typing mistakes, or try another passkey.',
  agreement:
    'The privacy note has changed. Nothing is saved to your account until you agree to it.',
  full: 'Your account is full. New answers stay on this device.',
  taken: 'Another player has just taken this name. Choose another one.',
  outdated:
    'Another device has a newer version of DuckDeck. Close this one everywhere and open it again to update.',
  canceled: 'Nothing happened, because your device did not confirm that it is you.',
  'has-passkey': 'This device already has a passkey for your account.',
  invalid: 'Something went wrong. Your answers are safe on this device.',
  missing: 'Something went wrong. Your answers are safe on this device.',
  failed: 'Something went wrong. Your answers are safe on this device.',
};

/** Whether the account has everything that is on this device. */
export function describeSync(state: SyncState): string {
  switch (state) {
    case 'waiting':
      return 'New answers are saved to your account when you are back on the home screen.';
    case 'syncing':
      return 'Saving your progress…';
    case 'done':
      return 'All of your progress is saved to your account.';
    case 'unreachable':
      return 'Your account cannot be reached right now. New answers are saved to it later.';
    default:
      return troubleTexts[state];
  }
}
