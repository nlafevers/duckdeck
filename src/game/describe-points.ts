export function formatPoints(points: number): string {
  return points.toLocaleString('en-US', { maximumFractionDigits: 1 });
}

/** Points in a sentence, such as "1 point" or "2.4 points". */
export function describePoints(points: number): string {
  return `${formatPoints(points)} ${points === 1 ? 'point' : 'points'}`;
}
