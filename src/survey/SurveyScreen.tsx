import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { toLimits, type Survey, type SurveyPhoto } from './survey';
import { CardPhoto } from '../game/CardPhoto';
import { PhotoCredit } from '../game/PhotoCredit';

/** A photo that the player saw, and for how long. */
export interface SeenPhoto {
  photo: SurveyPhoto;
  shownMs: number;
}

interface SurveyScreenProps {
  survey: Survey;
  /** Called after the last photo, or when the player wants to report early. */
  onDone: (seen: readonly SeenPhoto[]) => void;
}

/** The photos of a survey, one after another. Use a new `key` for each survey. */
export function SurveyScreen({ survey, onDone }: SurveyScreenProps) {
  const { photos, settings } = survey;
  const { photoMs } = toLimits(settings);
  const [index, setIndex] = useState(0);
  const [seen, setSeen] = useState<readonly SeenPhoto[]>([]);
  const [shownAt, setShownAt] = useState<number | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const photo = photos[index];
  const nextImageUrl = photos[index + 1]?.source.photo.imageUrl;
  const isLast = index === photos.length - 1;

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  // Fetch the next photo while the player looks at this one.
  useEffect(() => {
    if (nextImageUrl) new Image().src = nextImageUrl;
  }, [nextImageUrl]);

  /** The photos so far. One that never showed does not count. */
  function listSeen(): readonly SeenPhoto[] {
    if (!photo || shownAt === null) return seen;
    return [...seen, { photo, shownMs: performance.now() - shownAt }];
  }

  function goOn() {
    const updated = listSeen();
    if (isLast) {
      onDone(updated);
      return;
    }
    setSeen(updated);
    setIndex(index + 1);
    setShownAt(null);
  }

  const onExpire = useEffectEvent(goOn);
  useEffect(() => {
    if (photoMs === null || shownAt === null) return;
    const ending = setTimeout(() => {
      onExpire();
    }, photoMs);
    return () => {
      clearTimeout(ending);
    };
  }, [photoMs, shownAt]);

  if (!photo) return null;
  const { card, source } = photo;
  return (
    <main className="screen round">
      <div className="round__bar">
        <p aria-live="polite">
          Photo {index + 1} of {photos.length}
        </p>
        <button
          type="button"
          className="button button--quiet"
          onClick={() => {
            onDone(listSeen());
          }}
        >
          Report now
        </button>
      </div>
      <h1 className="question__title" ref={headingRef} tabIndex={-1}>
        Which birds, and how many?
      </h1>
      <CardPhoto
        key={card.photo}
        imageUrl={source.photo.imageUrl}
        crop={card.crop}
        alt="The birds to count"
        onReady={() => {
          setShownAt((time) => time ?? performance.now());
        }}
        onSkip={goOn}
      />
      <PhotoCredit photo={source.photo} cropped={card.crop !== null} showSource={false} />
      <div className="sticky-bar">
        <button type="button" className="button" disabled={shownAt === null} onClick={goOn}>
          {isLast ? 'Write the report' : 'Next photo'}
        </button>
      </div>
    </main>
  );
}
