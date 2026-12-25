import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  PlusCircle,
  RefreshCw,
  Swords,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import { ConfirmModal } from '@/components/ConfirmModal';
import { MatchCard } from '@/components/MatchCard';
import { EmptyState, ErrorBanner, LoadingState } from '@/components/StatusStates';
import { adminRebuildAllRatings, fetchOverviewStats } from '@/services/api';
import type { MatchWithDetails } from '@/types/database';

export function AdminDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [totalPlayers, setTotalPlayers] = useState(0);
  const [totalMatches, setTotalMatches] = useState(0);
  const [recentMatches, setRecentMatches] = useState<MatchWithDetails[]>([]);
  const [rebuildOpen, setRebuildOpen] = useState(false);
  const [rebuilding, setRebuilding] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadStats = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchOverviewStats();
      setTotalPlayers(data.totalPlayers);
      setTotalMatches(data.totalMatches);
      setRecentMatches(data.recentMatches);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu quản trị.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const handleRebuild = async () => {
    setRebuilding(true);
    setError(null);
    try {
      const res = await adminRebuildAllRatings();
      setRebuildOpen(false);
      setToast(
        `Đã tính lại toàn bộ lịch sử Elo cho ${res.players_count} người chơi từ ${res.matches_count} trận đấu.`
      );
      await loadStats();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tính lại Elo.');
      setRebuildOpen(false);
    } finally {
      setRebuilding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
          Tổng quan quản trị
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Theo dõi hoạt động và thao tác nhanh với hệ thống CUBE ELO.
        </p>
      </div>

      {toast && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-win/40 bg-win/10 p-4 text-sm text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-win" />
            <span>{toast}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs font-semibold text-emerald-300 hover:underline"
          >
            Đóng
          </button>
        </div>
      )}

      {error && <ErrorBanner message={error} onRetry={loadStats} />}

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="esports-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
            <span>Tổng người chơi</span>
            <Users className="h-4 w-4 text-accent-cyan" />
          </div>
          <p className="mt-2 font-mono text-4xl font-extrabold text-white">
            {loading ? '—' : totalPlayers}
          </p>
        </div>

        <div className="esports-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
            <span>Tổng trận hoàn tất</span>
            <Swords className="h-4 w-4 text-accent-blue" />
          </div>
          <p className="mt-2 font-mono text-4xl font-extrabold text-white">
            {loading ? '—' : totalMatches}
          </p>
        </div>

        <div className="esports-card p-5 sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
            <span>Cấu hình Elo</span>
            <Trophy className="h-4 w-4 text-amber-300" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-accent-cyan">1000 / K=32</p>
          <p className="mt-1 text-xs text-slate-400">BO3 tùy chỉnh • Tổng biến động = 0</p>
        </div>
      </div>

      {/* Quick Actions */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-white">Thao tác nhanh</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link to="/admin/matches/new" className="esports-card-hover flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-cyan/15 text-accent-cyan">
              <PlusCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">Tạo trận đấu</p>
              <p className="text-xs text-slate-400">Nhập BO3 mới</p>
            </div>
          </Link>

          <Link to="/admin/players" className="esports-card-hover flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-blue/15 text-accent-blue">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">Quản lý người chơi</p>
              <p className="text-xs text-slate-400">Thêm hoặc sửa tên</p>
            </div>
          </Link>

          <Link to="/admin/matches" className="esports-card-hover flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-win/15 text-win">
              <Swords className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">Sửa / xóa trận</p>
              <p className="text-xs text-slate-400">Tự động tính lại Elo</p>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setRebuildOpen(true)}
            className="esports-card-hover flex items-center gap-3 p-4 text-left"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-draw/15 text-amber-300">
              <RefreshCw className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">Tính lại toàn bộ Elo</p>
              <p className="text-xs text-slate-400">Đồng bộ lịch sử</p>
            </div>
          </button>
        </div>
      </section>

      {/* Recent Activity */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-white">Hoạt động gần đây</h2>
          <Link to="/admin/matches" className="text-xs font-semibold text-accent-cyan hover:underline">
            Xem tất cả trận đấu
          </Link>
        </div>

        {loading ? (
          <LoadingState label="Đang tải hoạt động gần đây..." />
        ) : recentMatches.length === 0 ? (
          <EmptyState
            title="Chưa có trận đấu nào"
            description="Hãy thêm ít nhất 2 người chơi và tạo trận BO3 đầu tiên."
            action={
              <Link to="/admin/matches/new" className="btn-primary">
                <PlusCircle className="h-4 w-4" />
                Tạo trận đấu đầu tiên
              </Link>
            }
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {recentMatches.map((m) => (
              <MatchCard key={m.id} match={m} />
            ))}
          </div>
        )}
      </section>

      <ConfirmModal
        open={rebuildOpen}
        title="Tính lại toàn bộ lịch sử Elo?"
        description="Hệ thống sẽ đặt lại tất cả người chơi về 1000 Elo và chạy lại tuần tự toàn bộ trận đấu đã hoàn tất theo thứ tự thời gian trong một giao dịch duy nhất."
        confirmLabel="Tính lại ngay"
        loading={rebuilding}
        onConfirm={handleRebuild}
        onCancel={() => setRebuildOpen(false)}
      />
    </div>
  );
}
