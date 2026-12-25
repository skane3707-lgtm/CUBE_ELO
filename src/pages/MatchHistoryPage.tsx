import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, History, Search, SlidersHorizontal } from 'lucide-react';
import { MatchCard } from '@/components/MatchCard';
import { EmptyState, ErrorBanner, LoadingState } from '@/components/StatusStates';
import { fetchAllMatches } from '@/services/api';
import type { MatchWithDetails } from '@/types/database';

const PAGE_SIZE = 12;

export function MatchHistoryPage() {
  const [matches, setMatches] = useState<MatchWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [resultFilter, setResultFilter] = useState<'ALL' | 'DECISIVE' | 'DRAW'>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const loadMatches = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAllMatches();
      setMatches(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải lịch sử trận đấu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMatches();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const fromTime = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const toTime = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;

    return matches.filter((m) => {
      if (q) {
        const nameA = (m.player_a?.nickname || '').toLowerCase();
        const nameB = (m.player_b?.nickname || '').toLowerCase();
        if (!nameA.includes(q) && !nameB.includes(q)) return false;
      }

      if (resultFilter === 'DRAW' && m.winner_id !== null) return false;
      if (resultFilter === 'DECISIVE' && m.winner_id === null) return false;

      const playedTime = new Date(m.played_at).getTime();
      if (fromTime !== null && playedTime < fromTime) return false;
      if (toTime !== null && playedTime > toTime) return false;

      return true;
    });
  }, [matches, search, resultFilter, dateFrom, dateTo]);

  useEffect(() => {
    setPage(1);
  }, [search, resultFilter, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-accent-cyan">
          <History className="h-4 w-4" />
          Toàn bộ kết quả BO3
        </div>
        <h1 className="mt-1 font-display text-2xl font-extrabold text-white sm:text-3xl">
          Lịch sử trận đấu
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Nhấn vào từng trận để xem chi tiết từng hiệp, scramble và biến động Elo.
        </p>
      </div>

      {/* Filters */}
      <div className="esports-card p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
          <SlidersHorizontal className="h-3.5 w-3.5 text-accent-cyan" />
          Tìm kiếm và lọc
        </div>
        <div className="grid gap-3 md:grid-cols-4 md:items-end">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tên người chơi..."
              className="input-field pl-10"
            />
          </div>

          <select
            value={resultFilter}
            onChange={(e) => setResultFilter(e.target.value as 'ALL' | 'DECISIVE' | 'DRAW')}
            className="input-field"
          >
            <option value="ALL">Tất cả kết quả</option>
            <option value="DECISIVE">Có người thắng</option>
            <option value="DRAW">Trận hòa</option>
          </select>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="filter-date-from" className="mb-1 block text-[11px] font-medium text-slate-400">
                Từ ngày
              </label>
              <input
                id="filter-date-from"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="input-field px-2.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="filter-date-to" className="mb-1 block text-[11px] font-medium text-slate-400">
                Đến ngày
              </label>
              <input
                id="filter-date-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="input-field px-2.5 text-xs"
              />
            </div>
          </div>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadMatches} />}

      {loading ? (
        <LoadingState label="Đang tải lịch sử trận đấu..." />
      ) : paginated.length === 0 ? (
        <EmptyState
          title="Không có trận đấu phù hợp"
          description={
            matches.length === 0
              ? 'Chưa có trận đấu hoàn tất nào trong cơ sở dữ liệu.'
              : 'Hãy thử thay đổi từ khóa tìm kiếm hoặc bộ lọc ngày.'
          }
        />
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            {paginated.map((match) => (
              <MatchCard key={match.id} match={match} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
              <p className="text-xs text-slate-400">
                Hiển thị {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filtered.length)} trên {filtered.length} trận đấu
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
