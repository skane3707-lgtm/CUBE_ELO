import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  ExternalLink,
  Info,
  Pencil,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { ConfirmModal } from '@/components/ConfirmModal';
import { EmptyState, ErrorBanner, LoadingState } from '@/components/StatusStates';
import { formatElo, formatEloExact, formatWinRate } from '@/lib/format';
import {
  adminCreatePlayer,
  adminDeletePlayer,
  adminUpdatePlayerNickname,
  fetchAllRankedPlayers,
} from '@/services/api';
import type { RankedPlayer } from '@/types/database';

export function AdminPlayersPage() {
  const [players, setPlayers] = useState<RankedPlayer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [newNickname, setNewNickname] = useState('');
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<RankedPlayer | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadPlayers = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAllRankedPlayers();
      setPlayers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách người chơi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlayers();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = newNickname.trim();
    if (cleaned.length < 2 || cleaned.length > 40) {
      setError('Biệt danh người chơi phải từ 2 đến 40 ký tự.');
      return;
    }

    setCreating(true);
    setError(null);
    setToast(null);
    try {
      const created = await adminCreatePlayer(cleaned);
      setNewNickname('');
      setToast(`Đã thêm người chơi "${created.nickname}" với Elo khởi điểm 1000.`);
      await loadPlayers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thêm người chơi.');
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (player: RankedPlayer) => {
    setEditingId(player.id);
    setEditValue(player.nickname);
    setError(null);
  };

  const handleSaveEdit = async (playerId: string) => {
    const cleaned = editValue.trim();
    if (cleaned.length < 2 || cleaned.length > 40) {
      setError('Biệt danh người chơi phải từ 2 đến 40 ký tự.');
      return;
    }

    setSavingEdit(true);
    setError(null);
    setToast(null);
    try {
      await adminUpdatePlayerNickname(playerId, cleaned);
      setEditingId(null);
      setToast(`Đã cập nhật biệt danh thành "${cleaned}".`);
      await loadPlayers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật biệt danh.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    setToast(null);
    try {
      await adminDeletePlayer(deleteTarget.id);
      setToast(`Đã xóa người chơi "${deleteTarget.nickname}".`);
      setDeleteTarget(null);
      await loadPlayers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa người chơi.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
          Quản lý người chơi
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Thêm người chơi mới, chỉnh sửa biệt danh và xem nhanh thống kê Elo.
        </p>
      </div>

      {/* Policy Note */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-accent-cyan/25 bg-accent-cyan/5 p-4 text-xs text-slate-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent-cyan" />
        <p>
          Để đảm bảo toàn vẹn dữ liệu, quản trị viên <strong className="text-white">không thể chỉnh sửa trực tiếp điểm Elo</strong>.
          Điểm Elo chỉ thay đổi thông qua tạo, sửa hoặc xóa trận đấu và luôn được tính lại toàn bộ theo lịch sử.
        </p>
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

      {error && <ErrorBanner message={error} />}

      {/* Add Player Form */}
      <form onSubmit={handleCreate} className="esports-card flex flex-col gap-3 p-5 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="new-nickname" className="mb-1.5 block text-xs font-semibold text-slate-300">
            Thêm người chơi mới (khởi điểm 1000 Elo)
          </label>
          <input
            id="new-nickname"
            type="text"
            value={newNickname}
            onChange={(e) => setNewNickname(e.target.value)}
            placeholder="Nhập biệt danh (2–40 ký tự)..."
            maxLength={40}
            className="input-field"
          />
        </div>
        <button type="submit" disabled={creating} className="btn-primary shrink-0">
          <UserPlus className="h-4 w-4" />
          {creating ? 'Đang thêm...' : 'Thêm người chơi'}
        </button>
      </form>

      {/* Player Table */}
      {loading ? (
        <LoadingState label="Đang tải danh sách người chơi..." />
      ) : players.length === 0 ? (
        <EmptyState
          title="Chưa có người chơi nào"
          description="Hãy nhập biệt danh ở form phía trên để thêm người chơi đầu tiên."
        />
      ) : (
        <div className="esports-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-canvas/80 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="w-16 px-4 py-3.5 text-center">Hạng</th>
                  <th className="px-4 py-3.5">Biệt danh</th>
                  <th className="px-4 py-3.5 text-right">Elo</th>
                  <th className="hidden px-4 py-3.5 text-right sm:table-cell">T / B / H</th>
                  <th className="hidden px-4 py-3.5 text-right md:table-cell">Số trận</th>
                  <th className="hidden px-4 py-3.5 text-right md:table-cell">Tỉ lệ thắng</th>
                  <th className="w-40 px-4 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {players.map((p) => (
                  <tr key={p.id} className="hover:bg-surface-hover/60">
                    <td className="px-4 py-3.5 text-center font-mono text-xs font-bold text-slate-400">
                      #{p.rank}
                    </td>
                    <td className="px-4 py-3.5">
                      {editingId === p.id ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            maxLength={40}
                            className="input-field max-w-[220px] py-1.5 text-xs"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(p.id)}
                            disabled={savingEdit}
                            className="rounded-lg bg-win/20 p-1.5 text-win hover:bg-win/30"
                            title="Lưu"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            disabled={savingEdit}
                            className="rounded-lg bg-surface-elevated p-1.5 text-slate-400 hover:text-white"
                            title="Hủy"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <span className="font-semibold text-white">{p.nickname}</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono">
                      <span className="font-bold text-accent-cyan">{formatElo(p.elo)}</span>
                      <span className="block text-[10px] text-slate-500">{formatEloExact(p.elo)}</span>
                    </td>
                    <td className="hidden px-4 py-3.5 text-right font-mono text-xs sm:table-cell">
                      <span className="text-win">{p.wins}</span> /{' '}
                      <span className="text-loss">{p.losses}</span> /{' '}
                      <span className="text-amber-300">{p.draws}</span>
                    </td>
                    <td className="hidden px-4 py-3.5 text-right font-mono text-xs text-slate-300 md:table-cell">
                      {p.matches_played}
                    </td>
                    <td className="hidden px-4 py-3.5 text-right font-mono text-xs text-slate-300 md:table-cell">
                      {formatWinRate(p.win_rate)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/players/${p.id}`}
                          className="rounded-lg border border-border bg-canvas/80 p-2 text-slate-300 hover:border-accent-cyan/40 hover:text-accent-cyan"
                          title="Xem hồ sơ & lịch sử Elo"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => startEdit(p)}
                          className="rounded-lg border border-border bg-canvas/80 p-2 text-slate-300 hover:border-accent-cyan/40 hover:text-accent-cyan"
                          title="Sửa biệt danh"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          disabled={p.matches_played > 0}
                          className="rounded-lg border border-border bg-canvas/80 p-2 text-slate-300 hover:border-loss/40 hover:text-loss disabled:cursor-not-allowed disabled:opacity-35"
                          title={
                            p.matches_played > 0
                              ? 'Không thể xóa người chơi đã có trận đấu'
                              : 'Xóa người chơi'
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Xóa người chơi "${deleteTarget?.nickname ?? ''}"?`}
        description="Người chơi này chưa có trận đấu nào. Hành động này sẽ xóa vĩnh viễn hồ sơ khỏi cơ sở dữ liệu."
        confirmLabel="Xóa người chơi"
        danger
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
