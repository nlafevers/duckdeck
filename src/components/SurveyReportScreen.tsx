import { useEffect, useRef, useState } from 'react';
import type { Taxon } from '../content/schema';
import { listCountKinds, type Survey, type SurveyReport } from '../game/survey';
import type { CountKind, Counts } from '../game/survey-score';
import { NumberField } from './NumberField';
import { TypedAnswer } from './TypedAnswer';

interface SurveyReportScreenProps {
  survey: Survey;
  /** How many photos the player saw. */
  photoCount: number;
  /** The birds to choose from. Empty when the player types the names. */
  list: readonly Taxon[];
  /** Every bird in the collection, to judge typed names. */
  names: readonly Taxon[];
  onFile: (report: SurveyReport) => void;
  /** Leaves without a report. */
  onQuit: () => void;
}

const kindLabels: Record<CountKind, string> = { birds: 'Birds', drakes: 'Drakes', hens: 'Hens' };

interface Row {
  taxon: Taxon;
  counts: Counts;
}

/** Where the player says which birds were there, and how many. */
export function SurveyReportScreen({
  survey,
  photoCount,
  list,
  names,
  onFile,
  onQuit,
}: SurveyReportScreenProps) {
  const { settings, suggestNames } = survey;
  const isTyped = settings.naming === 'typed';
  const [rows, setRows] = useState<readonly Row[]>(() =>
    list.map((taxon) => ({ taxon, counts: {} })),
  );
  /** Counts typed names, so that the text box starts empty after each one. */
  const [typedCount, setTypedCount] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  function setCount({ id }: Taxon, kind: CountKind, count: number) {
    setRows(
      rows.map((row) =>
        row.taxon.id === id ? { ...row, counts: { ...row.counts, [kind]: count } } : row,
      ),
    );
  }

  return (
    <main className="screen round">
      <h1 className="question__title" ref={headingRef} tabIndex={-1}>
        What was there?
      </h1>
      <p>
        You saw {photoCount} {photoCount === 1 ? 'photo' : 'photos'}. Add up the birds of each
        species.{' '}
        {isTyped
          ? 'Type the name of each species that was there.'
          : 'Not every species in the list was there, so leave out the others.'}
      </p>
      {isTyped && (
        <TypedAnswer
          key={typedCount}
          names={names}
          suggest={suggestNames}
          submitLabel="Add"
          disabled={false}
          onAnswer={({ taxon }) => {
            setTypedCount(typedCount + 1);
            if (rows.some((row) => row.taxon.id === taxon.id)) return;
            setRows([...rows, { taxon, counts: {} }]);
          }}
        />
      )}
      {rows.length > 0 && (
        <ul className="report" aria-label="Your report">
          {rows.map(({ taxon, counts }) => (
            <li key={taxon.id} className="report__row">
              <strong>{taxon.commonName}</strong>
              <div className="report__numbers">
                {listCountKinds(taxon, settings).map((kind) => (
                  <NumberField
                    key={kind}
                    label={kindLabels[kind]}
                    about={taxon.commonName}
                    value={counts[kind] ?? 0}
                    onChange={(count) => {
                      setCount(taxon, kind, count);
                    }}
                  />
                ))}
              </div>
              {isTyped && (
                <button
                  type="button"
                  className="link-button"
                  aria-label={`Remove ${taxon.commonName}`}
                  onClick={() => {
                    setRows(rows.filter((row) => row.taxon.id !== taxon.id));
                  }}
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="sticky-bar">
        <button
          type="button"
          className="button"
          onClick={() => {
            onFile(rows);
          }}
        >
          File the report
        </button>
        <button type="button" className="button button--quiet" onClick={onQuit}>
          Quit
        </button>
      </div>
    </main>
  );
}
