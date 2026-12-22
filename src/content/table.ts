export type Row = (string | number)[];

/** Formats rows as a Markdown table, padded so it also reads well in a terminal. */
export function formatTable(header: string[], rows: Row[]): string {
  const cells = [header, ...rows.map((row) => row.map(String))];
  const widths = header.map((_, column) =>
    Math.max(3, ...cells.map((row) => row[column]?.length ?? 0)),
  );
  const lines = cells.map(
    (row) => `| ${widths.map((width, i) => (row[i] ?? '').padEnd(width)).join(' | ')} |`,
  );
  const divider = `| ${widths.map((width) => '-'.repeat(width)).join(' | ')} |`;
  return [lines[0], divider, ...lines.slice(1)].join('\n');
}
