import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { formatDateTimeVi, formatEloDelta } from '@/lib/format';
import type { MatchWithDetails } from '@/types/database';

export function MatchCard({ match }: { match: MatchWithDetails }) {
  const histA = match.elo_history?.find((h) => h.player_id === match.player_a_id);
  const histB = match.elo_history?.find((h) => h.player_id === match.player_b_id);
  const isDraw = match.winner_id === null;
  const aWon = match.winner_id === match.player_a_id;
  const bWon = match.winner_id === match.player_b_id;

  return (
    <Link
      to={`/matches/${match.id}`}
      className="group block rounded-xl border border-border bg-canvas/80 p-3.5 transition-colors duration-150 hover:border-border-bright hover:bg-surface-hover sm:p-4"
    >
      <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-500">
        <span>{formatDateTimeVi(match.played_at)}</span>
        <div className="flex items-center gap-1.5">
          <span
            className={`rounded-full px-2 py-0.5 font-medium ${
              isDraw
                ? 'bg-draw/15 text-amber-300'
                : 'bg-white/10 text-neutral-200'
            }`}
          >
            {isDraw ? 'Hòa' : aWon ? `${match.player_a?.nickname} thắng` : `${match.player_b?.nickname} thắng`}
          </span>
          <ChevronRight className="h-3.5 w-3.5 text-neutral-600 transition-transform group-hover:translate-x-0.5 group-hover:text-neutral-300" />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
        {/* Player A */}
        <div className="min-w-0 text-left">
          <p
            className={`truncate text-sm font-semibold ${
              aWon ? 'text-white' : bWon ? 'text-neutral-400' : 'text-neutral-200'
            }`}
          >
            {match.player_a?.nickname ?? 'Người chơi A'}
          </p>
          {histA && (
            <span
              className={`mt-0.5 inline-block font-mono text-[11px] font-medium ${
                histA.elo_change > 0
                  ? 'text-win'
                  : histA.elo_change < 0
                    ? 'text-loss'
                    : 'text-amber-300'
              }`}
            >
              {formatEloDelta(histA.elo_change)}
            </span>
          )}
        </div>

        {/* Score pill */}
        <div className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 font-mono text-sm font-bold">
          <span className={aWon ? 'text-white' : bWon ? 'text-neutral-500' : 'text-amber-300'}>
            {match.score_a}
          </span>
          <span className="text-neutral-600">–</span>
          <span className={bWon ? 'text-white' : aWon ? 'text-neutral-500' : 'text-amber-300'}>
            {match.score_b}
          </span>
        </div>

        {/* Player B */}
        <div className="min-w-0 text-right">
          <p
            className={`truncate text-sm font-semibold ${
              bWon ? 'text-white' : aWon ? 'text-neutral-400' : 'text-neutral-200'
            }`}
          >
            {match.player_b?.nickname ?? 'Người chơi B'}
          </p>
          {histB && (
            <span
              className={`mt-0.5 inline-block font-mono text-[11px] font-medium ${
                histB.elo_change > 0
                  ? 'text-win'
                  : histB.elo_change < 0
                    ? 'text-loss'
                    : 'text-amber-300'
              }`}
            >
              {formatEloDelta(histB.elo_change)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
