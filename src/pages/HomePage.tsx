import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, History, Trophy } from 'lucide-react';
import { CubeEloLogo } from '@/components/CubeEloLogo';
import { MatchCard } from '@/components/MatchCard';
import { EmptyState, ErrorBanner, LoadingState } from '@/components/StatusStates';
import { formatElo, formatWinRate } from '@/lib/format';
import { fetchOverviewStats } from '@/services/api';
import { isSupabaseConfigured } from '@/lib/supabase';
import type { MatchWithDetails, RankedPlayer } from '@/types/database';

export function HomePage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [totalPlayers, setTotalPlayers] = useState(0);
  const [totalMatches, setTotalMatches] = useState(0);
  const [players, setPlayers] = useState<RankedPlayer[]>([]);
  const [recentMatches, setRecentMatches] = useState<MatchWithDetails[]>([]);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchOverviewStats();
      setTotalPlayers(data.totalPlayers);
      setTotalMatches(data.totalMatches);
      setPlayers(data.topPlayers);
      setRecentMatches(data.recentMatches);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu trang chủ.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const leaderboardPreview = players.slice(0, 15);

  return (
    <div className="space-y-6">
      {/* Compact Minimalist Black Hero Header matching the reference mood */}
      <section className="flex flex-col gap-5 border-b border-border/80 pb-6 md:flex-row md:items-end md:justify-between">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-canvas px-3 py-1 text-[11px] font-medium text-neutral-400">
            <CubeEloLogo size={14} showText={false} />
            <span>Rubik 3×3 • BO3 tùy chỉnh • K = 32</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Xếp hạng đối đầu,
            <br className="hidden sm:block" /> tối giản và minh bạch.
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-neutral-400">
            Theo dõi thứ hạng Elo và lịch sử đấu BO3 trực tiếp theo thời gian thực. Mọi người chơi bắt đầu từ <span className="font-medium text-neutral-200">1000 Elo</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-4 rounded-full border border-border bg-canvas px-4 py-2 text-xs">
            <div>
              <span className="font-mono text-sm font-bold text-white">
                {loading ? '—' : totalPlayers}
              </span>{' '}
              <span className="text-neutral-500">người chơi</span>
            </div>
            <span className="h-3.5 w-px bg-border" />
            <div>
              <span className="font-mono text-sm font-bold text-white">
                {loading ? '—' : totalMatches}
              </span>{' '}
              <span className="text-neutral-500">trận đấu</span>
            </div>
          </div>

          <Link to="/leaderboard" className="btn-primary py-2 text-xs sm:text-sm">
            Xem tất cả
          </Link>
        </div>
      </section>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {loading ? (
        <LoadingState label="Đang tải bảng xếp hạng và lịch sử đấu..." />
      ) : (
        /* Split Panel: Desktop LEFT = Bảng xếp hạng, RIGHT = Lịch sử đấu
           Mobile: TOP = Bảng xếp hạng, BOTTOM = Lịch sử đấu */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.15fr_1fr] lg:items-start">
          {/* LEFT (Desktop) / TOP (Mobile): Bảng xếp hạng */}
          <section className="overflow-hidden rounded-2xl border border-border bg-[#17191E]">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Trophy className="h-4 w-4 text-neutral-300" />
                <h2 className="text-base font-semibold text-white">Bảng xếp hạng</h2>
                <span className="rounded-full bg-canvas px-2 py-0.5 font-mono text-[11px] text-neutral-400">
                  {totalPlayers}
                </span>
              </div>
              <Link
                to="/leaderboard"
                className="inline-flex items-center gap-1 text-xs font-medium text-neutral-400 transition-colors hover:text-white"
              >
                Đầy đủ <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {leaderboardPreview.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border/80 text-[11px] font-medium uppercase tracking-wider text-neutral-500">
                    <tr>
                      <th className="w-12 px-4 py-3 text-center">#</th>
                      <th className="px-4 py-3">Người chơi</th>
                      <th className="px-4 py-3 text-right">Elo</th>
                      <th className="hidden px-4 py-3 text-right sm:table-cell">T / B / H</th>
                      <th className="hidden px-4 py-3 text-right sm:table-cell">Tỉ lệ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {leaderboardPreview.map((p) => (
                      <tr
                        key={p.id}
                        className="transition-colors hover:bg-surface-hover/80"
                      >
                        <td className="px-4 py-3.5 text-center font-mono text-xs font-semibold">
                          <span
                            className={
                              p.rank === 1
                                ? 'inline-flex h-6 w-6 items-center justify-center rounded-full bg-white text-canvas'
                                : p.rank === 2
                                  ? 'inline-flex h-6 w-6 items-center justify-center rounded-full bg-neutral-300/20 text-neutral-100'
                                  : p.rank === 3
                                    ? 'inline-flex h-6 w-6 items-center justify-center rounded-full bg-neutral-500/20 text-neutral-300'
                                    : 'text-neutral-500'
                            }
                          >
                            {p.rank}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <Link
                            to={`/players/${p.id}`}
                            className="font-medium text-white hover:underline"
                          >
                            {p.nickname}
                          </Link>
                          <div className="mt-0.5 text-[11px] text-neutral-500 sm:hidden">
                            {p.wins}T – {p.losses}B – {p.draws}H • {formatWinRate(p.win_rate)}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-bold text-white">
                          {formatElo(p.elo)}
                        </td>
                        <td className="hidden px-4 py-3.5 text-right font-mono text-xs sm:table-cell">
                          <span className="text-win">{p.wins}</span>
                          <span className="text-neutral-600">/</span>
                          <span className="text-loss">{p.losses}</span>
                          <span className="text-neutral-600">/</span>
                          <span className="text-draw">{p.draws}</span>
                        </td>
                        <td className="hidden px-4 py-3.5 text-right font-mono text-xs text-neutral-400 sm:table-cell">
                          {formatWinRate(p.win_rate)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-5">
                <EmptyState
                  title={isSupabaseConfigured ? 'Chưa có người chơi nào' : 'Chưa kết nối Supabase'}
                  description={
                    isSupabaseConfigured
                      ? 'Quản trị viên hãy thêm người chơi tại /admin để bắt đầu bảng xếp hạng.'
                      : 'Cấu hình VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY trong file .env để tải dữ liệu thực.'
                  }
                />
              </div>
            )}
          </section>

          {/* RIGHT (Desktop) / BOTTOM (Mobile): Lịch sử đấu */}
          <section className="overflow-hidden rounded-2xl border border-border bg-[#17191E]">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div className="flex items-center gap-2.5">
                <History className="h-4 w-4 text-neutral-300" />
                <h2 className="text-base font-semibold text-white">Lịch sử đấu</h2>
                <span className="rounded-full bg-canvas px-2 py-0.5 font-mono text-[11px] text-neutral-400">
                  {totalMatches}
                </span>
              </div>
              <Link
                to="/matches"
                className="inline-flex items-center gap-1 text-xs font-medium text-neutral-400 transition-colors hover:text-white"
              >
                Tất cả <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {recentMatches.length > 0 ? (
              <div className="space-y-2.5 p-4">
                {recentMatches.map((match) => (
                  <MatchCard key={match.id} match={match} />
                ))}
              </div>
            ) : (
              <div className="p-5">
                <EmptyState
                  title="Chưa có trận đấu nào"
                  description="Kết quả các trận BO3 hoàn tất sẽ xuất hiện tại đây kèm biến động điểm Elo."
                />
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
