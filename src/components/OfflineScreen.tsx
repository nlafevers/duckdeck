import { useEffect, useRef } from 'react';
import { findMissing, sumBytes, type Download } from '../game/downloads';
import type { Downloads } from '../offline/use-downloads';
import { InstallGuide } from './InstallGuide';

interface OfflineScreenProps {
  /** Every pack and flyway that can be downloaded. */
  available: readonly Download[];
  downloads: Downloads;
  online: boolean;
  /** Whether this browser can keep photos. */
  supported: boolean;
  /** Whether the player wants to play without other photos, also with a connection. */
  onlyDownloaded: boolean;
  onOnlyDownloadedChange: (onlyDownloaded: boolean) => void;
  onDone: () => void;
}

function describeSize(bytes: number): string {
  return bytes < 100_000 ? 'less than 0.1 MB' : `${(bytes / 1_000_000).toFixed(1)} MB`;
}

const problems = {
  connection: 'The download stopped. Check your connection, and try again.',
  storage: 'The photos could not be saved. This device may be out of space.',
};

interface DownloadEntryProps {
  download: Download;
  downloads: Downloads;
  stored: ReadonlySet<string>;
  online: boolean;
}

/** One flyway of a pack: its size, and the button to get or remove its photos. */
function DownloadEntry({ download, downloads, stored, online }: DownloadEntryProps) {
  const { id, pack, flyway, photos } = download;
  const name = `${pack.name}, ${flyway.name}`;
  const { chosen, running, start, cancel, remove } = downloads;
  const missing = findMissing(download, stored);
  const isChosen = chosen.includes(id);
  const isRunning = running?.id === id;

  function describeState(): string {
    const count = `${String(photos.length)} photos`;
    if (missing.length === photos.length) return `${count}, ${describeSize(sumBytes(photos))}`;
    if (missing.length > 0) {
      const left = `${String(missing.length)} left to download`;
      return `${count}, ${left}, ${describeSize(sumBytes(missing))}`;
    }
    return isChosen ? `${count}, on this device` : `${count}, needs no more space`;
  }

  return (
    <li className="download">
      <div className="download__text">
        <strong>{flyway.name}</strong>
        <span>{describeState()}</span>
      </div>
      {isRunning ? (
        <>
          <progress
            value={running.done}
            max={Math.max(running.total, 1)}
            aria-label={`Downloading ${name}`}
          />
          <button type="button" className="button button--quiet" onClick={cancel}>
            Stop
          </button>
        </>
      ) : (
        <>
          {(missing.length > 0 || !isChosen) && (
            <button
              type="button"
              className="button"
              aria-label={`Download ${name}`}
              disabled={running !== null || !online}
              onClick={() => {
                start(download);
              }}
            >
              Download
            </button>
          )}
          {isChosen && (
            <button
              type="button"
              className="button button--quiet"
              aria-label={`Remove ${name}`}
              disabled={running !== null}
              onClick={() => {
                remove(download);
              }}
            >
              Remove
            </button>
          )}
        </>
      )}
    </li>
  );
}

/** Installing the app, and downloading photos to play without a connection. */
export function OfflineScreen({
  available,
  downloads,
  online,
  supported,
  onlyDownloaded,
  onOnlyDownloadedChange,
  onDone,
}: OfflineScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const { stored, running, problem } = downloads;
  const packs = [...new Map(available.map(({ pack }) => [pack.id, pack])).values()];
  const everyPhoto = new Map(
    available.flatMap(({ photos }) => photos.map((photo) => [photo.imageUrl, photo] as const)),
  );
  const onDevice = [...everyPhoto.values()].filter(({ imageUrl }) => stored?.has(imageUrl));

  return (
    <main className="screen offline">
      <h1 ref={headingRef} tabIndex={-1}>
        Play offline
      </h1>
      <InstallGuide />
      {!supported ? (
        <p>This browser cannot keep photos, so DuckDeck needs a connection here.</p>
      ) : (
        stored && (
          <>
            <p>
              Download the photos for the flyways you want to play without a connection. Flyways
              share many birds, so another one may take little more space.
            </p>
            {packs.map((pack) => (
              <section key={pack.id} className="panel" aria-label={pack.name}>
                <h2>{pack.name}</h2>
                <ul className="downloads">
                  {available
                    .filter((download) => download.pack.id === pack.id)
                    .map((download) => (
                      <DownloadEntry
                        key={download.id}
                        download={download}
                        downloads={downloads}
                        stored={stored}
                        online={online}
                      />
                    ))}
                </ul>
              </section>
            ))}
            <p role="status">
              {running
                ? `${String(running.done)} of ${String(running.total)} photos downloaded`
                : `On this device: ${String(onDevice.length)} photos, ${
                    onDevice.length > 0 ? describeSize(sumBytes(onDevice)) : '0 MB'
                  }`}
            </p>
            {problem && (
              <p className="notice" role="alert">
                {problems[problem]}
              </p>
            )}
            {!online && <p>You are offline. Downloads need a connection.</p>}
            <div className="checkboxes checkboxes--single">
              <div className="checkboxes__option">
                <label>
                  <input
                    type="checkbox"
                    checked={onlyDownloaded}
                    aria-describedby="only-downloaded-description"
                    onChange={() => {
                      onOnlyDownloadedChange(!onlyDownloaded);
                    }}
                  />
                  Use only downloaded photos
                </label>
                <p id="only-downloaded-description" className="checkboxes__description">
                  Turn this on where the signal is weak, or to save mobile data. Without a
                  connection, DuckDeck does this by itself.
                </p>
              </div>
            </div>
          </>
        )
      )}
      <button type="button" className="button" onClick={onDone}>
        Done
      </button>
    </main>
  );
}
