import { useState } from 'react';
import { askToInstall, useInstallWay } from '../offline/install';
import { useUpdate } from '../offline/updates';
import { closeInstallNotice, isInstallNoticeClosed } from '../storage/install-notice';

/** A new version of the app, or how to install it. The home screen never interrupts a round. */
export function HomeNotices({ onInstallHelp }: { onInstallHelp: () => void }) {
  const update = useUpdate();
  const installWay = useInstallWay();
  const [isClosed, setIsClosed] = useState(isInstallNoticeClosed);

  if (update) {
    return (
      <section className="home__notice" aria-label="New version">
        <p>A new version of DuckDeck is ready.</p>
        <button type="button" className="button" onClick={update}>
          Update now
        </button>
      </section>
    );
  }
  if (installWay === 'none' || isClosed) return null;
  return (
    <section className="home__notice" aria-label="Install DuckDeck">
      <p>
        <strong>Install DuckDeck</strong> on your home screen, to play without a connection and to
        keep your progress safe.
        {installWay === 'by-hand' &&
          ' It is best to do this first, because the app starts fresh, without your progress from the browser.'}
      </p>
      <div className="actions">
        <button
          type="button"
          className="button"
          onClick={() => {
            if (installWay === 'prompt') askToInstall().catch(console.error);
            else onInstallHelp();
          }}
        >
          {installWay === 'prompt' ? 'Install' : 'Show me how'}
        </button>
        <button
          type="button"
          className="button button--quiet"
          onClick={() => {
            closeInstallNotice();
            setIsClosed(true);
          }}
        >
          Not now
        </button>
      </div>
    </section>
  );
}
