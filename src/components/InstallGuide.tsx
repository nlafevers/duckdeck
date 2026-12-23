import { askToInstall, useInstallWay } from '../offline/install';

/** How to install DuckDeck on this device. Shows nothing where that is done or not possible. */
export function InstallGuide() {
  const way = useInstallWay();
  if (way === 'none') return null;
  return (
    <section className="panel" aria-labelledby="install-heading">
      <h2 id="install-heading">Install DuckDeck</h2>
      {way === 'prompt' ? (
        <>
          <p>
            The app opens from your home screen, and the browser is less likely to clear your
            progress and photos.
          </p>
          <button
            type="button"
            className="button"
            onClick={() => {
              askToInstall().catch(console.error);
            }}
          >
            Install
          </button>
        </>
      ) : (
        <>
          <ol>
            <li>Tap the Share button of your browser. It may be behind the ••• button.</li>
            <li>Choose “Add to Home Screen”, and then “Add”.</li>
            <li>Open DuckDeck from your home screen, and download photos there.</li>
          </ol>
          <p>
            Install it before you play. The app starts fresh, without the progress and photos from
            your browser.
          </p>
        </>
      )}
    </section>
  );
}
