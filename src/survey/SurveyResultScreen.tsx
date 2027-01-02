import { useEffect, useRef } from 'react';
import { modeNames } from '../game/mode-names';
import { isMissed, type FiledSurvey } from './survey';
import { closeness } from './survey-score';
import { CardPhoto } from '../game/CardPhoto';
import { describePoints, formatPoints } from '../game/describe-points';
import { NewAwards, type ResultAwards } from '../progress/NewAwards';
import { PhotoCredit } from '../game/PhotoCredit';
import { describeCounts, surveyStreakName } from './survey-texts';

interface SurveyResultScreenProps {
  filed: FiledSurvey;
  /** The points from all surveys, including this one. */
  lifetimeScore: number;
  /** What the survey earned, or null to leave it out. */
  awards: ResultAwards | null;
  /** Whether this survey could not be saved on the device. */
  saveFailed: boolean;
  onAgain: () => void;
  onChange: () => void;
  onLearn: () => void;
  onHome: () => void;
}

/** The report beside what was really there, and the photos again. */
export function SurveyResultScreen({
  filed: { seen, lines, value, score },
  lifetimeScore,
  awards,
  saveFailed,
  onAgain,
  onChange,
  onLearn,
  onHome,
}: SurveyResultScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const isPerfect = lines.every((line) => closeness(line.seen, line.reported) === 1);
  const missed = lines.filter(isMissed).map(({ taxon }) => taxon.commonName);

  return (
    <main className="screen summary">
      <h1 ref={headingRef} tabIndex={-1}>
        {isPerfect ? 'A perfect report!' : 'Your survey'}
      </h1>
      <p className="summary__score">{describePoints(score)}</p>
      <NewAwards awards={awards} streakName={surveyStreakName} />
      <p>
        A report without a mistake earns {describePoints(value)}. Every species counts the same, and
        the closer your number, the more it earns.
      </p>
      <table className="survey">
        <thead>
          <tr>
            <th scope="col">Species</th>
            <th scope="col">You reported</th>
            <th scope="col">Was there</th>
            <th scope="col">Right</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.taxon.id}>
              <th scope="row">{line.taxon.commonName}</th>
              <td>{describeCounts(line.reported)}</td>
              <td>{describeCounts(line.seen)}</td>
              <td>{Math.round(closeness(line.seen, line.reported) * 100)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        All surveys: <strong>{formatPoints(lifetimeScore)}</strong>
      </p>
      {missed.length > 0 && (
        <section aria-labelledby="review-heading">
          <h2 id="review-heading">Species to review</h2>
          <p>
            You did not report them, so they come up in {modeNames.learning} while their packs are
            turned on.
          </p>
          <ul className="summary__review">
            {missed.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </section>
      )}
      {saveFailed && (
        <p className="notice" role="alert">
          Your survey could not be saved on this device. Private browsing or full storage can cause
          this.
        </p>
      )}
      <div className="actions">
        <button type="button" className="button" onClick={onAgain}>
          Survey again
        </button>
        <button type="button" className="button button--quiet" onClick={onChange}>
          Change survey
        </button>
        <button type="button" className="button button--quiet" onClick={onLearn}>
          {modeNames.learning}
        </button>
        <button type="button" className="button button--quiet" onClick={onHome}>
          Home
        </button>
      </div>
      <section aria-labelledby="photos-heading">
        <h2 id="photos-heading">What you saw</h2>
        <ol className="survey__photos">
          {seen.map(({ card, source, taxon, counts }) => (
            <li key={card.photo}>
              <strong>
                {taxon.commonName}: {describeCounts(counts)}
              </strong>
              <CardPhoto imageUrl={source.photo.imageUrl} crop={card.crop} alt={taxon.commonName} />
              <PhotoCredit photo={source.photo} cropped={card.crop !== null} showSource />
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
