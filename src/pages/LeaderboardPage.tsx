import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, ChevronLeft, ChevronRight, Crown, Medal, Search, Trophy } from 'lucide-react';
import { EmptyState, ErrorBanner, LoadingState } from '@/components/StatusStates';
import { formatElo, formatWinRate } from '@/lib/format';
import { fetchAllRankedPlayers } from '@/services/api';
import type { RankedPlayer } from '@/types/database';

const PAGE_SIZE = 15;

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 font-mono text-xs font-bold text-[#090A0C]">
        <Crown className="h-3.5 w-3.5" /> 1
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-neutral-300/20 px-2.5 py-1 font-mono text-xs font-bold text-neutral-100 ring-1 ring-neutral-300/30">
        <Medal className="h-3.5 w-3.5" /> 2
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-neutral-500/20 px-2.5 py-1 font-mono text-xs font-bold text-neutral-300 ring-1 ring-neutral-500/30">
        <Award className="h-3.5 w-3.5" /> 3
      </span>
    );
  }
  return <span className="font-mono text-sm font-semibold text-neutral-500">#{rank}</span>;
}

export function LeaderboardPage() {
  const [players, setPlayers] = useState<RankedPlayer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return players;
    return players.filter((p) => p.nickname.toLowerCase().includes(q));
  }, [players, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-accent-cyan">
            <Trophy className="h-4 w-4" />
            Xếp hạng toàn hệ thống
          </div>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-white sm:text-3xl">
            Bảng xếp hạng
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Sắp xếp theo điểm Elo giảm dần. Elo khởi điểm: 1000 • K = 32 • Có thể âm.
          </p>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm người chơi theo biệt danh..."
            className="input-field pl-10"
          />
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadPlayers} />}

      {loading ? (
        <LoadingState label="Đang tải bảng xếp hạng..." />
      ) : paginated.length === 0 ? (
        <EmptyState
          title={search ? 'Không tìm thấy người chơi phù hợp' : 'Chưa có người chơi nào'}
          description={
            search
              ? `Không có người chơi nào khớp với "${search}".`
              : 'Bảng xếp hạng sẽ hiển thị khi quản trị viên thêm người chơi.'
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="esports-card hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-canvas/80 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="w-20 px-5 py-3.5 text-center">Hạng</th>
                    <th className="px-5 py-3.5">Người chơi</th>
                    <th className="px-5 py-3.5 text-right">Điểm Elo</th>
                    <th className="px-5 py-3.5 text-right">Thắng</th>
                    <th className="px-5 py-3.5 text-right">Thua</th>
                    <th className="px-5 py-3.5 text-right">Hòa</th>
                    <th className="px-5 py-3.5 text-right">Số trận</th>
                    <th className="w-40 px-5 py-3.5 text-right">Tỉ lệ thắng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {paginated.map((p) => (
                    <tr
                      key={p.id}
                      className={`transition-colors hover:bg-surface-hover/80 ${
                        p.rank <= 3 ? 'bg-accent-cyan/[0.03]' : ''
                      }`}
                    >
                      <td className="px-5 py-4 text-center">
                        <RankBadge rank={p.rank} />
                      </td>
                      <td className="px-5 py-4">
                        <Link
                          to={`/players/${p.id}`}
                          className="font-semibold text-white transition-colors hover:text-accent-cyan"
                        >
                          {p.nickname}
                        </Link>
                      </td>
                      <td className="px-5 py-4 text-right font-mono text-base font-extrabold text-accent-cyan">
                        {formatElo(p.elo)}
                      </td>
                      <td className="px-5 py-4 text-right font-mono font-semibold text-win">
                        {p.wins}
                      </td>
                      <td className="px-5 py-4 text-right font-mono font-semibold text-loss">
                        {p.losses}
                      </td>
                      <td className="px-5 py-4 text-right font-mono font-semibold text-amber-300">
                        {p.draws}
                      </td>
                      <td className="px-5 py-4 text-right font-mono text-slate-300">
                        {p.matches_played}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex flex-col items-end gap-1">
                          <span className="font-mono text-xs font-semibold text-slate-200">
                            {formatWinRate(p.win_rate)}
                          </span>
                          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-canvas">
                            <div
                              className="h-full rounded-full bg-neutral-200"
                              style={{ width: `${Math.min(100, Math.max(0, p.win_rate))}%` }}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {paginated.map((p) => (
              <Link
                key={p.id}
                to={`/players/${p.id}`}
                className={`esports-card-hover block p-4 ${
                  p.rank <= 3 ? 'border-accent-cyan/30' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <RankBadge rank={p.rank} />
                    <span className="truncate font-display text-base font-bold text-white">
                      {p.nickname}
                    </span>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-lg font-extrabold text-accent-cyan">
                      {formatElo(p.elo)}
                    </p>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">Elo</p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-5 gap-1.5 rounded-xl border border-border/80 bg-canvas/70 p-2.5 text-center text-xs">
                  <div>
                    <p className="font-mono font-bold text-win">{p.wins}</p>
                    <p className="text-[10px] text-slate-400">Thắng</p>
                  </div>
                  <div>
                    <p className="font-mono font-bold text-loss">{p.losses}</p>
                    <p className="text-[10px] text-slate-400">Thua</p>
                  </div>
                  <div>
                    <p className="font-mono font-bold text-amber-300">{p.draws}</p>
                    <p className="text-[10px] text-slate-400">Hòa</p>
                  </div>
                  <div>
                    <p className="font-mono font-bold text-slate-200">{p.matches_played}</p>
                    <p className="text-[10px] text-slate-400">Trận</p>
                  </div>
                  <div>
                    <p className="font-mono font-bold text-accent-cyan">
                      {Math.round(p.win_rate)}%
                    </p>
                    <p className="text-[10px] text-slate-400">Tỉ lệ</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
              <p className="text-xs text-slate-400">
                Hiển thị {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filtered.length)} trên {filtered.length} người chơi
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage === 1}
                  className="btn-secondary px-3 py-2 text-xs"
                >
                  <ChevronLeft className="h-4 w-4" /> Trước
                </button>
                <span className="px-2 font-mono text-xs text-slate-300">
                  Trang {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage === totalPages}
                  className="btn-secondary px-3 py-2 text-xs"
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
