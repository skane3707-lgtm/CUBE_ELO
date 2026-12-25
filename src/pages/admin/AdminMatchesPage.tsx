import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ExternalLink, Pencil, PlusCircle, Search, Trash2 } from 'lucide-react';
import { ConfirmModal } from '@/components/ConfirmModal';
import { EmptyState, ErrorBanner, LoadingState } from '@/components/StatusStates';
import { formatDateTimeVi, formatEloDelta } from '@/lib/format';
import { adminDeleteMatch, fetchAllMatches } from '@/services/api';
import type { MatchWithDetails } from '@/types/database';

export function AdminMatchesPage() {
  const [matches, setMatches] = useState<MatchWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<MatchWithDetails | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadMatches = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAllMatches();
      setMatches(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách trận đấu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMatches();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return matches;
    return matches.filter(
      (m) =>
        m.player_a?.nickname.toLowerCase().includes(q) ||
        m.player_b?.nickname.toLowerCase().includes(q)
    );
  }, [matches, search]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    setToast(null);
    try {
      await adminDeleteMatch(deleteTarget.id);
      setDeleteTarget(null);
      setToast(
        'Đã xóa trận đấu và tính lại toàn bộ lịch sử Elo cùng thống kê Thắng/Thua/Hòa.'
      );
      await loadMatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa trận đấu.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
            Quản lý trận đấu
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Chỉnh sửa hoặc xóa trận đấu cũ sẽ tự động tính lại toàn bộ Elo và lịch sử sau đó.
          </p>
        </div>

        <Link to="/admin/matches/new" className="btn-primary shrink-0">
          <PlusCircle className="h-4 w-4" />
          Tạo trận đấu
        </Link>
      </div>

      {toast && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-win/40 bg-win/10 p-4 text-sm text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-win" />
            <span>{toast}</span>
          </div>
          <button type="button" onClick={() => setToast(null)} className="text-xs font-semibold hover:underline">
            Đóng
          </button>
        </div>
      )}

      {error && <ErrorBanner message={error} onRetry={loadMatches} />}

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Lọc trận đấu theo tên người chơi..."
          className="input-field pl-10"
        />
      </div>

      {loading ? (
        <LoadingState label="Đang tải danh sách trận đấu..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Không có trận đấu nào"
          description={search ? 'Không tìm thấy trận khớp với từ khóa.' : 'Hãy tạo trận đấu BO3 đầu tiên.'}
        />
      ) : (
        <div className="esports-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-canvas/80 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3.5">Thời gian</th>
                  <th className="px-4 py-3.5">Người chơi A</th>
                  <th className="px-4 py-3.5 text-center">Tỉ số</th>
                  <th className="px-4 py-3.5">Người chơi B</th>
                  <th className="hidden px-4 py-3.5 text-center md:table-cell">Kết quả</th>
                  <th className="w-36 px-4 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filtered.map((m) => {
                  const histA = m.elo_history?.find((h) => h.player_id === m.player_a_id);
                  const histB = m.elo_history?.find((h) => h.player_id === m.player_b_id);
                  return (
                    <tr key={m.id} className="hover:bg-surface-hover/60">
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-400">
                        {formatDateTimeVi(m.played_at)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="font-semibold text-white">{m.player_a?.nickname}</span>
                        {histA && (
                          <span
                            className={`ml-2 font-mono text-xs ${
                              histA.elo_change > 0
                                ? 'text-win'
                                : histA.elo_change < 0
                                  ? 'text-loss'
                                  : 'text-amber-300'
                            }`}
                          >
                            ({formatEloDelta(histA.elo_change)})
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono font-bold text-accent-cyan">
                        {m.score_a} – {m.score_b}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="font-semibold text-white">{m.player_b?.nickname}</span>
                        {histB && (
                          <span
                            className={`ml-2 font-mono text-xs ${
                              histB.elo_change > 0
                                ? 'text-win'
                                : histB.elo_change < 0
                                  ? 'text-loss'
                                  : 'text-amber-300'
                            }`}
                          >
                            ({formatEloDelta(histB.elo_change)})
                          </span>
                        )}
                      </td>
                      <td className="hidden px-4 py-3.5 text-center md:table-cell">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            m.winner_id === null
                              ? 'bg-draw/15 text-amber-300'
                              : 'bg-accent-cyan/15 text-accent-cyan'
                          }`}
                        >
                          {m.winner_id === null
                            ? 'Hòa'
                            : m.winner_id === m.player_a_id
                              ? `${m.player_a?.nickname} thắng`
                              : `${m.player_b?.nickname} thắng`}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            to={`/matches/${m.id}`}
                            className="rounded-lg border border-border bg-canvas/80 p-2 text-slate-300 hover:border-accent-cyan/40 hover:text-accent-cyan"
                            title="Xem chi tiết"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                          <Link
                            to={`/admin/matches/${m.id}/edit`}
                            className="rounded-lg border border-border bg-canvas/80 p-2 text-slate-300 hover:border-accent-cyan/40 hover:text-accent-cyan"
                            title="Chỉnh sửa trận đấu"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(m)}
                            className="rounded-lg border border-border bg-canvas/80 p-2 text-slate-300 hover:border-loss/40 hover:text-loss"
                            title="Xóa trận đấu"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Xóa trận đấu lịch sử?"
        description={
          deleteTarget
            ? `Bạn sắp xóa trận ${deleteTarget.player_a?.nickname} (${deleteTarget.score_a}–${deleteTarget.score_b}) ${deleteTarget.player_b?.nickname}. Toàn bộ lịch sử Elo, điểm hiện tại và thống kê Thắng/Thua/Hòa của mọi người chơi sẽ được tính lại tự động trong một giao dịch.`
            : ''
        }
        confirmLabel="Xóa & tính lại Elo"
        danger
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
