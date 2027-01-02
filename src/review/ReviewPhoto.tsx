import { useEffect, useRef, useState } from 'react';
import type { Taxon } from '../content/schema';
import type { Traits } from '../content/traits';
import type { Review, UncertainPhoto } from './protocol';
import { CardPhoto } from '../game/CardPhoto';
import { PhotoCredit } from '../game/PhotoCredit';
import { TraitQuestions } from '../game/TraitQuestions';

interface ReviewPhotoProps {
  photo: UncertainPhoto;
  /** Every bird in the collection. */
  birds: readonly Taxon[];
  /** Whether the last answer is still on its way. */
  isSending: boolean;
  onAnswer: (review: Review) => void;
  onSkip: () => void;
}

/** Asks what a photo shows, and never says what is right. Use a new `key` for each photo. */
export function ReviewPhoto({ photo, birds, isSending, onAnswer, onSkip }: ReviewPhotoProps) {
  const [isShown, setIsShown] = useState(false);
  const [species, setSpecies] = useState<Taxon | null>(null);
  const [traits, setTraits] = useState<Traits>({});
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, [species]);

  const choices = photo.choices.flatMap((id) => birds.find((bird) => bird.id === id) ?? []);

  function name(bird: Taxon | null) {
    // Without the species, the rest says little about the photo.
    if (bird && photo.traits.length > 0) setSpecies(bird);
    else onAnswer({ photo: photo.id, species: bird?.id ?? null });
  }

  return (
    <>
      <h1 className="question__title" ref={headingRef} tabIndex={-1}>
        {species ? 'What else can you tell?' : 'What species is this?'}
      </h1>
      <CardPhoto
        imageUrl={photo.imageUrl}
        crop={photo.crop}
        alt="The bird to name"
        onReady={() => {
          setIsShown(true);
        }}
        onSkip={onSkip}
      />
      <PhotoCredit photo={photo} cropped={photo.crop !== null} showSource={false} />
      {species ? (
        <>
          <p className="question__species">
            Your answer: <strong>{species.commonName}</strong>{' '}
            <button
              type="button"
              className="link-button"
              disabled={isSending}
              onClick={() => {
                setSpecies(null);
                setTraits({});
              }}
            >
              Change
            </button>
          </p>
          <TraitQuestions
            taxon={species}
            asked={photo.traits}
            chosen={traits}
            onChoose={setTraits}
            onAnswer={({ sex, age, eclipse }) => {
              if (isSending) return;
              onAnswer({ photo: photo.id, species: species.id, sex, age, eclipse });
            }}
          />
        </>
      ) : (
        <>
          <div className="choices" role="group" aria-label="Choices">
            {choices.map((bird) => (
              <button
                key={bird.id}
                type="button"
                className="choice"
                disabled={!isShown || isSending}
                onClick={() => {
                  name(bird);
                }}
              >
                {bird.commonName}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="button button--quiet"
            disabled={!isShown || isSending}
            onClick={() => {
              name(null);
            }}
          >
            I can’t tell
          </button>
        </>
      )}
    </>
  );
}
