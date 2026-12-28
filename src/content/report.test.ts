import { describe, expect, it } from 'vitest';
import { makeLibrary } from './fixtures';
import { formatContentReport } from './report';

/** The table row that starts with a label, as trimmed cells. */
function row(report: string, label: string): string[] | undefined {
  return report
    .split('\n')
    .map((line) =>
      line
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim()),
    )
    .find((cells) => cells[0] === label);
}

describe('formatContentReport', () => {
  const report = formatContentReport(makeLibrary());

  it('counts taxa per group and flyway', () => {
    expect(row(report, 'dabbler')).toEqual(['dabbler', '2', '1', '1']);
    expect(row(report, 'Total')).toEqual(['Total', '2', '1', '1']);
  });

  it('shows where each taxon occurs', () => {
    expect(row(report, 'mallard')).toEqual(['mallard', 'common', '-']);
    expect(row(report, 'mottled-duck')).toEqual(['mottled-duck', '-', 'rare']);
  });

  it('counts a split state in both flyways', () => {
    expect(row(report, 'East')).toEqual(['East', '1', '0']);
    expect(row(report, 'West')).toEqual(['West', '1', '0']);
  });

  it('says which photos each species still needs before it can be mastered', () => {
    expect(report).toContain('0 of 2 species can be mastered');
    expect(report).toMatch(
      /\| mallard +\| 2 × Drakes on the water, 3 × Drakes in flight, .*Young birds/,
    );
  });
});
