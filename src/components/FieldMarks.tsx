/** What to look for on a bird. */
export function FieldMarks({ marks }: { marks: readonly string[] }) {
  return (
    <ul className="field-marks">
      {marks.map((mark) => (
        <li key={mark}>{mark}</li>
      ))}
    </ul>
  );
}
