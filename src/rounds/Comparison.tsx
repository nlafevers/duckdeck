import type { Crop, Taxon } from '../content/schema';
import type { DeckPhoto } from '../game/deck';
import { CardPhoto } from '../game/CardPhoto';
import { FieldMarks } from './FieldMarks';
import { PhotoCredit } from '../game/PhotoCredit';

interface ComparedBird {
  taxon: Taxon;
  /** Null when there is no photo, or only ones that the round still asks about. */
  source: DeckPhoto | null;
  crop: Crop | null;
}

interface ComparisonProps {
  chosen: ComparedBird;
  right: ComparedBird;
}

/** After a miss, the bird that the player named beside the one it was. */
export function Comparison({ chosen, right }: ComparisonProps) {
  return (
    <section className="comparison" aria-label="Compare the two birds">
      <Bird {...right} role="The answer" className="comparison__bird" />
      <Bird {...chosen} role="You said" className="comparison__bird comparison__bird--wrong" />
    </section>
  );
}

function Bird({
  taxon,
  source,
  crop,
  role,
  className,
}: ComparedBird & { role: string; className: string }) {
  return (
    <article className={className} aria-label={`${role}: ${taxon.commonName}`}>
      <p className="comparison__role">{role}</p>
      <h2>{taxon.commonName}</h2>
      {source ? (
        <>
          <CardPhoto imageUrl={source.photo.imageUrl} crop={crop} alt={taxon.commonName} />
          <PhotoCredit photo={source.photo} cropped={crop !== null} showSource />
        </>
      ) : (
        <p className="photo photo--none">No photo to show</p>
      )}
      <FieldMarks marks={taxon.fieldMarks} />
    </article>
  );
}
