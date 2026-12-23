import type { Taxon } from '../content/schema';

/** What to look for on a bird. */
export function FieldMarks({ taxon }: { taxon: Taxon }) {
  return (
    <ul className="field-marks">
      {taxon.fieldMarks.map((mark) => (
        <li key={mark}>{mark}</li>
      ))}
    </ul>
  );
}
