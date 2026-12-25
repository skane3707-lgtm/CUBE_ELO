import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Check, Copy, Info, Trophy } from 'lucide-react';
import { EmptyState, ErrorBanner, LoadingState } from '@/components/StatusStates';
import {
  formatDateTimeVi,
  formatElo,
  formatEloDelta,
  formatEloExact,
  formatSolveTime,
} from '@/lib/format';
import { fetchMatchDetail } from '@/services/api';
import type { MatchWithDetails } from '@/types/database';

export function MatchDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [match, setMatch] = useState<MatchWithDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedRound, setCopiedRound] = useState<number | null>(null);

  const loadDetail = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMatchDetail(id);
      setMatch(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải chi tiết trận đấu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [id]);

  const handleCopyScramble = async (roundNumber: number, scramble: string) => {
    try {
      await navigator.clipboard.writeText(scramble);
      setCopiedRound(roundNumber);
      setTimeout(() => setCopiedRound((prev) => (prev === roundNumber ? null : prev)), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  if (loading) return <LoadingState label="Đang tải chi tiết trận đấu..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadDetail} />;
  if (!match) {
    return (
      <EmptyState
        title="Không tìm thấy trận đấu"
        description="Trận đấu này không tồn tại hoặc đã bị quản trị viên xóa."
        action={
          <Link to="/matches" className="btn-secondary">
            Quay lại lịch sử
          </Link>
        }
      />
    );
  }

  const histA = match.elo_history?.find((h) => h.player_id === match.player_a_id);
  const histB = match.elo_history?.find((h) => h.player_id === match.player_b_id);
  const isDraw = match.winner_id === null;
  const aWon = match.winner_id === match.player_a_id;
  const bWon = match.winner_id === match.player_b_id;

  return (
    <div className="space-y-6">
      <Link
        to="/matches"
        className="inline-flex items-center gap-1.5 text-sm text-slate-400 transition-colors hover:text-accent-cyan"
      >
        <ArrowLeft className="h-4 w-4" />
        Quay lại lịch sử trận đấu
      </Link>

      {/* Match Header Banner */}
      <section className="esports-card relative overflow-hidden p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-400">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-accent-cyan" />
            {formatDateTimeVi(match.played_at)}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold ring-1 ${
              isDraw
                ? 'bg-draw/15 text-amber-300 ring-draw/35'
                : 'bg-win/15 text-win ring-win/35'
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            {isDraw
              ? 'KẾT QUẢ: HÒA (BO3)'
              : aWon
                ? `${match.player_a.nickname} THẮNG`
                : `${match.player_b.nickname} THẮNG`}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 items-center gap-6 md:grid-cols-[1fr_auto_1fr]">
          {/* Player A Summary */}
          <div className="flex flex-col items-center text-center md:items-start md:text-left">
            <Link
              to={`/players/${match.player_a_id}`}
              className={`font-display text-2xl font-extrabold transition-colors hover:text-accent-cyan sm:text-3xl ${
                aWon ? 'text-white' : bWon ? 'text-slate-400' : 'text-slate-100'
              }`}
            >
              {match.player_a.nickname}
            </Link>
            {histA && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 font-mono text-xs md:justify-start">
                <span className="rounded-lg bg-canvas px-2.5 py-1 text-slate-300 ring-1 ring-border">
                  Trước: {formatElo(histA.elo_before)}
                </span>
                <span
                  className={`rounded-lg px-2.5 py-1 font-bold ring-1 ${
                    histA.elo_change > 0
                      ? 'bg-win/15 text-win ring-win/30'
                      : histA.elo_change < 0
                        ? 'bg-loss/15 text-loss ring-loss/30'
                        : 'bg-draw/15 text-amber-300 ring-draw/30'
                  }`}
                >
                  {formatEloDelta(histA.elo_change, 2)}
                </span>
                <span className="rounded-lg bg-canvas px-2.5 py-1 font-bold text-accent-cyan ring-1 ring-accent-cyan/30">
                  Sau: {formatElo(histA.elo_after)}
                </span>
              </div>
            )}
            {histA && (
              <p className="mt-1.5 font-mono text-[11px] text-slate-500">
                Chính xác: {formatEloExact(histA.elo_before)} → {formatEloExact(histA.elo_after)}
              </p>
            )}
          </div>

          {/* Center Score */}
          <div className="mx-auto flex flex-col items-center">
            <div className="flex items-center gap-4 rounded-2xl border border-border-bright bg-canvas/90 px-8 py-4 font-mono text-4xl font-extrabold shadow-glow sm:text-5xl">
              <span className={aWon ? 'text-win' : bWon ? 'text-slate-400' : 'text-amber-300'}>
                {match.score_a}
              </span>
              <span className="text-slate-600">–</span>
              <span className={bWon ? 'text-win' : aWon ? 'text-slate-400' : 'text-amber-300'}>
                {match.score_b}
              </span>
            </div>
            <span className="mt-2 text-[11px] font-semibold uppercase tracking-widest text-slate-400">
              Tỉ số hiệp BO3
            </span>
          </div>

          {/* Player B Summary */}
          <div className="flex flex-col items-center text-center md:items-end md:text-right">
            <Link
              to={`/players/${match.player_b_id}`}
              className={`font-display text-2xl font-extrabold transition-colors hover:text-accent-cyan sm:text-3xl ${
                bWon ? 'text-white' : aWon ? 'text-slate-400' : 'text-slate-100'
              }`}
            >
              {match.player_b.nickname}
            </Link>
            {histB && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 font-mono text-xs md:justify-end">
                <span className="rounded-lg bg-canvas px-2.5 py-1 text-slate-300 ring-1 ring-border">
                  Trước: {formatElo(histB.elo_before)}
                </span>
                <span
                  className={`rounded-lg px-2.5 py-1 font-bold ring-1 ${
                    histB.elo_change > 0
                      ? 'bg-win/15 text-win ring-win/30'
                      : histB.elo_change < 0
                        ? 'bg-loss/15 text-loss ring-loss/30'
                        : 'bg-draw/15 text-amber-300 ring-draw/30'
                  }`}
                >
                  {formatEloDelta(histB.elo_change, 2)}
                </span>
                <span className="rounded-lg bg-canvas px-2.5 py-1 font-bold text-accent-cyan ring-1 ring-accent-cyan/30">
                  Sau: {formatElo(histB.elo_after)}
                </span>
              </div>
            )}
            {histB && (
              <p className="mt-1.5 font-mono text-[11px] text-slate-500">
                Chính xác: {formatEloExact(histB.elo_before)} → {formatEloExact(histB.elo_after)}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Round-by-Round Breakdown */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-white">Chi tiết từng hiệp</h2>

        <div className="space-y-3">
          {(match.rounds || []).map((round) => (
            <div key={round.id} className="esports-card p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-sm font-bold uppercase tracking-wider text-accent-cyan">
                  Hiệp {round.round_number}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${
                    round.result === 'DRAW'
                      ? 'bg-draw/15 text-amber-300 ring-draw/30'
                      : 'bg-accent-cyan/15 text-accent-cyan ring-accent-cyan/30'
                  }`}
                >
                  {round.result === 'DRAW'
                    ? 'Hòa hiệp'
                    : round.result === 'A_WIN'
                      ? `${match.player_a.nickname} thắng hiệp`
                      : `${match.player_b.nickname} thắng hiệp`}
                </span>
              </div>

              {/* Scramble */}
              <div className="mt-3 flex items-start justify-between gap-3 rounded-xl border border-border bg-canvas/85 p-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                    Scramble
                  </p>
                  <p className="mt-1 break-words font-mono text-xs leading-relaxed text-slate-200 sm:text-sm">
                    {round.scramble}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyScramble(round.round_number, round.scramble)}
                  className="shrink-0 rounded-lg border border-border bg-surface-elevated p-2 text-slate-300 transition-colors hover:border-accent-cyan/50 hover:text-accent-cyan"
                  title="Sao chép scramble"
                  aria-label="Sao chép scramble"
                >
                  {copiedRound === round.round_number ? (
                    <Check className="h-4 w-4 text-win" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>

              {/* Player Times */}
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div
                  className={`rounded-xl border p-3.5 text-center ${
                    round.result === 'A_WIN'
                      ? 'border-win/40 bg-win/10'
                      : round.result === 'DRAW'
                        ? 'border-draw/30 bg-draw/5'
                        : 'border-border bg-canvas/60'
                  }`}
                >
                  <p className="truncate text-xs text-slate-400">{match.player_a.nickname}</p>
                  <p
                    className={`mt-1 font-mono text-xl font-extrabold sm:text-2xl ${
                      round.status_a === 'DNF'
                        ? 'text-loss'
                        : round.result === 'A_WIN'
                          ? 'text-win'
                          : 'text-white'
                    }`}
                  >
                    {formatSolveTime(round.status_a, round.time_a)}
                  </p>
                </div>

                <div
                  className={`rounded-xl border p-3.5 text-center ${
                    round.result === 'B_WIN'
                      ? 'border-win/40 bg-win/10'
                      : round.result === 'DRAW'
                        ? 'border-draw/30 bg-draw/5'
                        : 'border-border bg-canvas/60'
                  }`}
                >
                  <p className="truncate text-xs text-slate-400">{match.player_b.nickname}</p>
                  <p
                    className={`mt-1 font-mono text-xl font-extrabold sm:text-2xl ${
                      round.status_b === 'DNF'
                        ? 'text-loss'
                        : round.result === 'B_WIN'
                          ? 'text-win'
                          : 'text-white'
                    }`}
                  >
                    {formatSolveTime(round.status_b, round.time_b)}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="flex items-start gap-2.5 rounded-2xl border border-border bg-surface/60 p-4 text-xs text-slate-400">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent-cyan" />
        <p>
          Đây là thể thức đối đầu 3x3 tùy chỉnh (BO3: người đầu tiên đạt 2 hiệp thắng sẽ thắng trận;
          nếu sau 3 hiệp không ai đạt 2 hiệp thắng thì trận đấu hòa). Điểm Elo chỉ được tính một lần
          cho toàn bộ trận đấu BO3. Không phải thể thức thi đấu WCA chính thức.
        </p>
      </div>
    </div>
  );
}
