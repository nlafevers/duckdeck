import type { Ranking } from '../daily/protocol';
import { formatPoints } from './describe-points';

interface RankingTableProps {
  title: string;
  ranking: Ranking;
  /** The player's own name on the leaderboard, or null. */
  name: string | null;
}

export function RankingTable({ title, ranking: { players, top, own }, name }: RankingTableProps) {
  if (top.length === 0) {
    return (
      <p>
        <strong>{title}:</strong> nobody is on the list yet.
      </p>
    );
  }
  const isListed = top.some((entry) => entry.name === name);
  const rows = own && name !== null && !isListed ? [...top, { ...own, name }] : top;
  return (
    <table className="ranking">
      <caption>
        {title} ({players} {players === 1 ? 'player' : 'players'})
      </caption>
      <thead>
        <tr>
          <th scope="col">Place</th>
          <th scope="col">Player</th>
          <th scope="col">Points</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.name} className={row.name === name ? 'ranking__own' : undefined}>
            <td>{row.place}</td>
            <td>
              {row.name}
              {row.name === name && ' (you)'}
            </td>
            <td>{formatPoints(row.points / 10)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
