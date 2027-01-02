import { licenseLinks } from '../content/licenses';
import type { Photo } from '../content/schema';

interface PhotoCreditProps {
  photo: Pick<Photo, 'attribution' | 'license' | 'sourceUrl'>;
  cropped: boolean;
  /** The photo's own page names the species, so its link waits until the player has answered. */
  showSource: boolean;
}

export function PhotoCredit({ photo, cropped, showSource }: PhotoCreditProps) {
  const license = licenseLinks[photo.license];
  return (
    <p className="credit">
      Photo: {photo.attribution}
      {cropped && ', cropped'}.{' '}
      <a href={license.url} target="_blank" rel="noreferrer">
        {license.name}
      </a>
      {showSource && (
        <>
          {' · '}
          <a href={photo.sourceUrl} target="_blank" rel="noreferrer">
            Original photo
          </a>
        </>
      )}
    </p>
  );
}
