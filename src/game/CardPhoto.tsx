import { useState, type CSSProperties } from 'react';
import type { Crop } from '../content/schema';

const wholePhoto: Crop = { x: 0, y: 0, width: 1, height: 1 };

interface CardPhotoProps {
  imageUrl: string;
  crop: Crop | null;
  alt: string;
  /** Called when the player can see the photo. */
  onReady?: () => void;
  /** Called when the player gives up on a photo that does not load. */
  onSkip?: () => void;
}

/** Shows one card's part of a photo, as large as the screen allows. */
export function CardPhoto({ imageUrl, crop, alt, onReady, onSkip }: CardPhotoProps) {
  const [aspectRatio, setAspectRatio] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const { x, y, width, height } = crop ?? wholePhoto;

  if (failed) {
    return (
      <div className="photo photo--failed" role="alert">
        <p>This photo could not be loaded. Check your connection.</p>
        <div className="actions">
          <button
            type="button"
            className="button"
            onClick={() => {
              setFailed(false);
            }}
          >
            Try again
          </button>
          {onSkip && (
            <button type="button" className="button button--quiet" onClick={onSkip}>
              Skip this photo
            </button>
          )}
        </div>
      </div>
    );
  }

  const frameStyle = { '--photo-ratio': aspectRatio ?? 1.5 } as CSSProperties;
  return (
    <div className="photo">
      {aspectRatio === null && <p className="photo__loading">Loading photo…</p>}
      <div className="photo__frame" style={frameStyle} hidden={aspectRatio === null}>
        <img
          className="photo__image"
          src={imageUrl}
          alt={alt}
          style={{
            width: `${String(100 / width)}%`,
            height: `${String(100 / height)}%`,
            left: `${String((-100 * x) / width)}%`,
            top: `${String((-100 * y) / height)}%`,
          }}
          onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => {
            setAspectRatio((naturalWidth * width) / (naturalHeight * height));
            onReady?.();
          }}
          onError={() => {
            setFailed(true);
          }}
        />
      </div>
    </div>
  );
}
