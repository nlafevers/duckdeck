import { useEffect, useRef, useState } from 'react';
import type { Taxon } from '../content/schema';
import { isBadShot, isMisnamed, toLimits, type Hunt, type HuntedCard, type HuntTurn } from './hunt';
import type { Response } from '../game/question';
import { CardPhoto } from '../game/CardPhoto';
import { Countdown } from '../game/Countdown';
import { describePoints } from '../game/describe-points';
import { describeHunted, describeViolation, describeWrongName, withArticle } from './hunt-texts';
import { PhotoCredit } from '../game/PhotoCredit';
import { TypedAnswer } from '../game/TypedAnswer';

interface HuntTurnViewProps {
  turn: HuntTurn;
  hunt: Hunt;
  names: readonly Taxon[];
  /** Whether the hunt is over after this bird. */
  isLast: boolean;
  onDecide: (hunted: HuntedCard, responseMs: number) => void;
  onNext: () => void;
  onSkip: () => void;
}

const unknown: Response = { species: null, traits: {}, typed: null, hints: [] };

function describeNaming(hunted: HuntedCard, isBad: boolean): string | null {
  const { response, question } = hunted;
  if (!response) return null;
  if (!isMisnamed(hunted)) return `You named it right: ${question.taxon.commonName}.`;
  const said = describeWrongName(response);
  return isBad ? `${said}.` : `${said}, so it earns nothing.`;
}

function Feedback({ hunted, hunt }: { hunted: HuntedCard; hunt: Hunt }) {
  const { action, violation, isUnclear } = hunted;
  const isBad = isBadShot(hunted, hunt.settings);
  const cost = `It costs ${describePoints(hunt.badShotCost * hunt.value)}.`;
  const bird = withArticle(describeHunted(hunted));
  const naming = describeNaming(hunted, isBad);
  const [verdict, details] =
    action === 'fire'
      ? isBad
        ? ['Bad shot.', violation ? cost : `It was legal, but you named it wrong. ${cost}`]
        : ['Good shot!', 'It goes in your bag.']
      : violation
        ? ['Right to hold.', null]
        : isUnclear
          ? ['It was legal.', 'Hardly anyone could tell from this photo, so holding costs nothing.']
          : ['You let a legal bird go.', null];
  return (
    <>
      <p>
        {action === null && 'Time is up. '}
        <strong>{verdict}</strong> This is {bird}. {violation && `${describeViolation(violation)} `}
        {details}
      </p>
      {naming && <p>{naming}</p>}
    </>
  );
}

/** One bird of a hunt: fire or hold, the name after a shot, and the verdict. */
export function HuntTurnView({
  turn,
  hunt,
  names,
  isLast,
  onDecide,
  onNext,
  onSkip,
}: HuntTurnViewProps) {
  const { question } = turn;
  const { card, source, taxon, choices, parts } = question;
  const [shownAt, setShownAt] = useState<number | null>(null);
  /** How long the player took to fire, while they still have to name the bird. */
  const [firedAfter, setFiredAfter] = useState<number | null>(null);
  const [hunted, setHunted] = useState<HuntedCard | null>(null);
  /** Whether the bird has flown on. */
  const [isGone, setIsGone] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const { answerMs, photoMs } = toLimits(hunt.settings);
  const isNaming = firedAfter !== null && !hunted;

  // Moving the focus keeps screen readers and small screens at the part that just changed.
  useEffect(() => {
    headingRef.current?.focus();
    if (hunted) nextRef.current?.focus();
  }, [hunted, isNaming]);

  useEffect(() => {
    if (photoMs === null || shownAt === null) return;
    const ending = setTimeout(() => {
      setIsGone(true);
    }, photoMs);
    return () => {
      clearTimeout(ending);
    };
  }, [photoMs, shownAt]);

  function finish(action: HuntedCard['action'], response: Response | null, responseMs: number) {
    const result: HuntedCard = { ...turn, action, response };
    setHunted(result);
    onDecide(result, responseMs);
  }

  function decide(action: HuntedCard['action']) {
    if (shownAt === null || firedAfter !== null || hunted) return;
    const responseMs = performance.now() - shownAt;
    if (action === 'fire' && parts.length > 0) setFiredAfter(responseMs);
    else finish(action, null, responseMs);
  }

  function name(response: Response) {
    if (firedAfter !== null && !hunted) finish('fire', response, firedAfter);
  }

  const isDeciding = !hunted && !isNaming;
  return (
    <>
      <h1 className="question__title" ref={headingRef} tabIndex={-1}>
        {isNaming ? 'What did you shoot?' : 'Fire or hold?'}
      </h1>
      {answerMs !== null && shownAt !== null && isDeciding && (
        <Countdown
          limitMs={answerMs}
          onExpire={() => {
            decide(null);
          }}
        />
      )}
      {isGone && !hunted ? (
        <p className="photo photo--none">The bird is gone.</p>
      ) : (
        <CardPhoto
          imageUrl={source.photo.imageUrl}
          crop={card.crop}
          alt={hunted ? taxon.commonName : 'The bird to identify'}
          onReady={() => {
            setShownAt((time) => time ?? performance.now());
          }}
          onSkip={onSkip}
        />
      )}
      <PhotoCredit photo={source.photo} cropped={card.crop !== null} showSource={hunted !== null} />

      {isDeciding && (
        <div className="choices" role="group" aria-label="Your decision">
          <button
            type="button"
            className="choice choice--fire"
            disabled={shownAt === null}
            onClick={() => {
              decide('fire');
            }}
          >
            Fire
          </button>
          <button
            type="button"
            className="choice"
            disabled={shownAt === null}
            onClick={() => {
              decide('hold');
            }}
          >
            Hold
          </button>
        </div>
      )}
      {isNaming && (
        <>
          {choices.length > 0 ? (
            <div className="choices" role="group" aria-label="Choices">
              {choices.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  className="choice"
                  onClick={() => {
                    name({ ...unknown, species: choice });
                  }}
                >
                  {choice.commonName}
                </button>
              ))}
            </div>
          ) : (
            <TypedAnswer
              names={names}
              suggest={parts[0]?.asked.way === 'typed-with-suggestions'}
              disabled={false}
              onAnswer={({ taxon: species, typed, hints }) => {
                name({ species, traits: {}, typed, hints });
              }}
            />
          )}
          <button
            type="button"
            className="button button--quiet"
            onClick={() => {
              name(unknown);
            }}
          >
            I don’t know
          </button>
        </>
      )}

      <div className="feedback" role="status">
        {hunted && <Feedback hunted={hunted} hunt={hunt} />}
      </div>
      {hunted && (
        <div className="sticky-bar">
          <button type="button" className="button" ref={nextRef} onClick={onNext}>
            {isLast ? 'See results' : 'Next bird'}
          </button>
        </div>
      )}
    </>
  );
}
