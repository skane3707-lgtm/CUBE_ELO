import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  Medal,
  Search,
  Trophy,
} from 'lucide-react';
import { EmptyState, ErrorBanner, LoadingState } from '@/components/StatusStates';
import { formatElo, formatWinRate } from '@/lib/format';
import { fetchAllRankedPlayers } from '@/services/api';
import { cn } from '@/lib/utils';
import type { RankedPlayer } from '@/types/database';

const PAGE_SIZE = 15;

type QuickFilter = 'ALL' | 'PLAYED' | 'NEGATIVE';

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/45 bg-amber-400/15 px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums text-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.14)]">
        <Crown className="h-3.5 w-3.5" /> 1
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-slate-300/40 bg-slate-300/15 px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums text-slate-200 shadow-[0_0_12px_rgba(203,213,225,0.1)]">
        <Medal className="h-3.5 w-3.5" /> 2
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-orange-400/40 bg-orange-500/15 px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums text-orange-300 shadow-[0_0_12px_rgba(251,146,60,0.1)]">
        <Award className="h-3.5 w-3.5" /> 3
      </span>
    );
  }
  return <span className="font-mono text-xs font-semibold tabular-nums text-neutral-500">#{rank}</span>;
}

export function LeaderboardPage({
  onSelectPlayer,
}: {
  /** Optional hook to open a BO3 match-history drawer on row click */
  onSelectPlayer?: (player: RankedPlayer) => void;
} = {}) {
  const [players, setPlayers] = useState<RankedPlayer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<QuickFilter>('ALL');
  const [page, setPage] = useState(1);
  const [copied, setCopied] = useState(false);

  const loadPlayers = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAllRankedPlayers();
      setPlayers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải bảng xếp hạng.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlayers();
  }, []);

  const totalMatches = useMemo(() => {
    const sumAppearances = players.reduce((acc, p) => acc + p.matches_played, 0);
    return Math.round(sumAppearances / 2);
  }, [players]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return players.filter((p) => {
      if (filter === 'PLAYED' && p.matches_played === 0) return false;
      if (filter === 'NEGATIVE' && p.elo >= 0) return false;
      if (q && !p.nickname.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [players, search, filter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [search, filter]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const renderEloCell = (elo: number) => {
    const isNegative = elo < 0;
    return (
      <span
        className={cn(
          'inline-flex items-center font-mono font-bold tabular-nums',
          isNegative ? 'text-loss' : 'text-white'
        )}
        title={isNegative ? 'Điểm Elo âm' : undefined}
      >
        {formatElo(elo)}
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Compact Context Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-neutral-400">
            <Trophy className="h-3.5 w-3.5" />
            Xếp hạng toàn hệ thống
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Bảng xếp hạng
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-400">
            <span>Sắp xếp theo Elo giảm dần. Elo khởi điểm: 1000 • K = 32 • Có thể âm.</span>
            <span className="inline-flex items-center rounded-full border border-border bg-canvas px-2.5 py-0.5 font-mono text-[11px] tabular-nums text-neutral-300">
              {players.length} người chơi
            </span>
            <span className="inline-flex items-center rounded-full border border-border bg-canvas px-2.5 py-0.5 font-mono text-[11px] tabular-nums text-neutral-300">
              {totalMatches} trận BO3
            </span>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-elevated px-2.5 py-0.5 text-[11px] font-medium text-neutral-300 transition-colors hover:border-border-bright hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-win" /> Đã sao chép
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" /> Sao chép link
                </>
              )}
            </button>
          </div>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm người chơi theo biệt danh..."
            className="input-field py-2 pl-9 text-xs sm:text-sm"
          />
        </div>
      </div>

      {/* Quick Filter Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { key: 'ALL', label: 'Tất cả' },
            { key: 'PLAYED', label: 'Đã đấu' },
            { key: 'NEGATIVE', label: 'Elo âm' },
          ] as const
        ).map((chip) => (
          <button
            key={chip.key}
            type="button"
            onClick={() => setFilter(chip.key)}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400',
              filter === chip.key
                ? 'border-neutral-300 bg-[#DCE0E5] text-[#090A0C]'
                : 'border-border bg-canvas text-neutral-400 hover:border-border-bright hover:text-white'
            )}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {error && <ErrorBanner message={error} onRetry={loadPlayers} />}

      {loading ? (
        <LoadingState label="Đang tải bảng xếp hạng..." />
      ) : paginated.length === 0 ? (
        <EmptyState
          title={
            search
              ? 'Không tìm thấy người chơi phù hợp'
              : filter !== 'ALL'
                ? 'Không có người chơi trong bộ lọc này'
                : 'Chưa có người chơi nào'
          }
          description={
            search
              ? `Không có người chơi nào khớp với "${search}".`
              : filter === 'NEGATIVE'
                ? 'Hiện chưa có người chơi nào có điểm Elo âm.'
                : filter === 'PLAYED'
                  ? 'Chưa có người chơi nào hoàn tất trận đấu BO3.'
                  : 'Bảng xếp hạng sẽ hiển thị khi quản trị viên thêm người chơi.'
          }
        />
      ) : (
        <>
          {/* Desktop Compact Table */}
          <div className="esports-card hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-canvas/80 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  <tr>
                    <th className="w-16 px-3 py-2.5 text-center">Hạng</th>
                    <th className="min-w-[170px] px-3 py-2.5">Người chơi</th>
                    <th className="w-24 px-3 py-2.5 text-right">Elo</th>
                    <th className="w-16 px-3 py-2.5 text-right">Thắng</th>
                    <th className="w-16 px-3 py-2.5 text-right">Thua</th>
                    <th className="w-16 px-3 py-2.5 text-right">Hòa</th>
                    <th className="w-16 px-3 py-2.5 text-right">Trận</th>
                    <th className="w-36 px-3 py-2.5 text-right">Tỉ lệ thắng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {paginated.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => onSelectPlayer?.(p)}
                      className={cn(
                        'group transition-colors duration-150 hover:bg-surface-hover/80',
                        onSelectPlayer && 'cursor-pointer',
                        p.rank === 1 && 'bg-amber-400/[0.035]',
                        p.rank === 2 && 'bg-slate-300/[0.025]',
                        p.rank === 3 && 'bg-orange-400/[0.025]'
                      )}
                    >
                      <td className="px-3 py-2.5 text-center">
                        <div className="inline-flex transition-transform duration-150 group-hover:translate-x-[2px] motion-reduce:transform-none">
                          <RankBadge rank={p.rank} />
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <Link
                          to={`/players/${p.id}`}
                          onClick={(e) => {
                            if (onSelectPlayer) e.stopPropagation();
                          }}
                          className="inline-block font-medium text-white transition-transform duration-150 hover:underline group-hover:translate-x-[2px] motion-reduce:transform-none"
                        >
                          {p.nickname}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 text-right text-[15px]">
                        {renderEloCell(p.elo)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-win">
                        {p.wins}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-loss">
                        {p.losses}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-amber-300">
                        {p.draws}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-neutral-300">
                        {p.matches_played}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {p.matches_played === 0 ? (
                          <span className="inline-flex rounded-full border border-border bg-canvas px-2 py-0.5 text-[11px] font-medium text-neutral-500">
                            Chưa đấu
                          </span>
                        ) : (
                          <div className="flex flex-col items-end gap-1">
                            <span className="font-mono text-xs font-semibold tabular-nums text-neutral-200">
                              {formatWinRate(p.win_rate)}
                            </span>
                            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-canvas">
                              <div
                                className="h-full rounded-full bg-neutral-200"
                                style={{ width: `${Math.min(100, Math.max(0, p.win_rate))}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-2.5 md:hidden">
            {paginated.map((p) => (
              <Link
                key={p.id}
                to={`/players/${p.id}`}
                onClick={(e) => {
                  if (onSelectPlayer) {
                    e.preventDefault();
                    onSelectPlayer(p);
                  }
                }}
                className={cn(
                  'esports-card-hover block p-3.5',
                  p.rank === 1 && 'border-amber-400/35',
                  p.rank === 2 && 'border-slate-300/30',
                  p.rank === 3 && 'border-orange-400/30'
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <RankBadge rank={p.rank} />
                    <span className="truncate text-sm font-semibold text-white">
                      {p.nickname}
                    </span>
                  </div>
                  <div className="text-right">
                    <p className="text-base leading-none">{renderEloCell(p.elo)}</p>
                    <p className="mt-0.5 text-[10px] uppercase tracking-wider text-neutral-500">Elo</p>
                  </div>
                </div>

                <div className="mt-2.5 grid grid-cols-5 gap-1 rounded-xl border border-border/80 bg-canvas/70 p-2 text-center text-xs tabular-nums">
                  <div>
                    <p className="font-mono font-bold text-win">{p.wins}</p>
                    <p className="text-[10px] text-neutral-500">Thắng</p>
                  </div>
                  <div>
                    <p className="font-mono font-bold text-loss">{p.losses}</p>
                    <p className="text-[10px] text-neutral-500">Thua</p>
                  </div>
                  <div>
                    <p className="font-mono font-bold text-amber-300">{p.draws}</p>
                    <p className="text-[10px] text-neutral-500">Hòa</p>
                  </div>
                  <div>
                    <p className="font-mono font-bold text-neutral-200">{p.matches_played}</p>
                    <p className="text-[10px] text-neutral-500">Trận</p>
                  </div>
                  <div>
                    <p className="font-mono font-bold text-neutral-200">
                      {p.matches_played === 0 ? '—' : `${Math.round(p.win_rate)}%`}
                    </p>
                    <p className="text-[10px] text-neutral-500">Tỉ lệ</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-col items-center justify-between gap-2 pt-1 sm:flex-row">
              <p className="font-mono text-xs tabular-nums text-neutral-400">
                Hiển thị {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filtered.length)} trên {filtered.length} người chơi
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage === 1}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  <ChevronLeft className="h-4 w-4" /> Trước
                </button>
                <span className="px-2 font-mono text-xs tabular-nums text-neutral-300">
                  Trang {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage === totalPages}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  Sau <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
