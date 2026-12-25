import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft, Calendar, TrendingUp, Trophy } from 'lucide-react';
import { EmptyState, ErrorBanner, LoadingState } from '@/components/StatusStates';
import { BASE_ELO } from '@/lib/elo';
import {
  formatDateTimeVi,
  formatDateVi,
  formatElo,
  formatEloDelta,
  formatEloExact,
  formatWinRate,
} from '@/lib/format';
import { fetchPlayerProfile } from '@/services/api';
import type { EloHistoryEntry, PlayerMatchItem, RankedPlayer } from '@/types/database';

interface ChartPoint {
  index: number;
  label: string;
  elo: number;
  displayElo: number;
  delta?: number;
  opponent?: string;
  date?: string;
}

export function PlayerProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [player, setPlayer] = useState<RankedPlayer | null>(null);
  const [eloHistory, setEloHistory] = useState<EloHistoryEntry[]>([]);
  const [matches, setMatches] = useState<PlayerMatchItem[]>([]);

  const loadProfile = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPlayerProfile(id);
      setPlayer(data.player);
      setEloHistory(data.eloHistory);
      setMatches(data.matches);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải hồ sơ người chơi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, [id]);

  const chartData = useMemo<ChartPoint[]>(() => {
    const matchMap = new Map<string, PlayerMatchItem>();
    for (const m of matches) matchMap.set(m.match.id, m);

    const points: ChartPoint[] = [
      {
        index: 0,
        label: 'Khởi điểm',
        elo: BASE_ELO,
        displayElo: BASE_ELO,
      },
    ];

    eloHistory.forEach((h, i) => {
      const item = matchMap.get(h.match_id);
      points.push({
        index: i + 1,
        label: `#${i + 1}`,
        elo: h.elo_after,
        displayElo: Math.round(h.elo_after),
        delta: h.elo_change,
        opponent: item?.opponent.nickname,
        date: formatDateVi(h.created_at),
      });
    });

    return points;
  }, [eloHistory, matches]);

  if (loading) return <LoadingState label="Đang tải hồ sơ người chơi..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadProfile} />;
  if (!player) {
    return (
      <EmptyState
        title="Không tìm thấy người chơi"
        description="Hồ sơ người chơi này không tồn tại hoặc đã bị xóa."
        action={
          <Link to="/leaderboard" className="btn-secondary">
            Quay lại bảng xếp hạng
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <Link
        to="/leaderboard"
        className="inline-flex items-center gap-1.5 text-sm text-slate-400 transition-colors hover:text-accent-cyan"
      >
        <ArrowLeft className="h-4 w-4" />
        Quay lại bảng xếp hạng
      </Link>

      {/* Player Header */}
      <section className="esports-card relative overflow-hidden p-6 sm:p-8">
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-accent-cyan/15 px-3 py-1 text-xs font-bold text-accent-cyan ring-1 ring-accent-cyan/30">
              <Trophy className="h-3.5 w-3.5" />
              Hạng #{player.rank}
            </div>
            <h1 className="mt-3 font-display text-3xl font-extrabold text-white sm:text-4xl">
              {player.nickname}
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Tham gia từ {formatDateVi(player.created_at)}
            </p>
          </div>

          <div className="rounded-2xl border border-accent-cyan/30 bg-canvas/80 px-6 py-4 text-center md:text-right">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
              Điểm Elo hiện tại
            </p>
            <p className="mt-1 font-mono text-4xl font-extrabold text-accent-cyan sm:text-5xl">
              {formatElo(player.elo)}
            </p>
            <p className="mt-1 font-mono text-[11px] text-slate-500">
              Chính xác: {formatEloExact(player.elo)}
            </p>
          </div>
        </div>

        {/* Stat Strip */}
        <div className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-xl border border-border bg-canvas/70 p-3.5">
            <p className="text-[11px] text-slate-400">Thắng</p>
            <p className="mt-1 font-mono text-2xl font-bold text-win">{player.wins}</p>
          </div>
          <div className="rounded-xl border border-border bg-canvas/70 p-3.5">
            <p className="text-[11px] text-slate-400">Thua</p>
            <p className="mt-1 font-mono text-2xl font-bold text-loss">{player.losses}</p>
          </div>
          <div className="rounded-xl border border-border bg-canvas/70 p-3.5">
            <p className="text-[11px] text-slate-400">Hòa</p>
            <p className="mt-1 font-mono text-2xl font-bold text-amber-300">{player.draws}</p>
          </div>
          <div className="rounded-xl border border-border bg-canvas/70 p-3.5">
            <p className="text-[11px] text-slate-400">Tổng số trận</p>
            <p className="mt-1 font-mono text-2xl font-bold text-white">{player.matches_played}</p>
          </div>
          <div className="col-span-2 rounded-xl border border-border bg-canvas/70 p-3.5 sm:col-span-1">
            <p className="text-[11px] text-slate-400">Tỉ lệ thắng</p>
            <p className="mt-1 font-mono text-2xl font-bold text-accent-cyan">
              {formatWinRate(player.win_rate)}
            </p>
          </div>
        </div>
      </section>

      {/* Elo History Chart */}
      <section className="esports-card p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <TrendingUp className="h-5 w-5 text-accent-cyan" />
          <h2 className="font-display text-lg font-bold text-white sm:text-xl">
            Biểu đồ lịch sử điểm Elo
          </h2>
        </div>

        {chartData.length <= 1 ? (
          <EmptyState
            title="Chưa có biến động Elo"
            description="Người chơi này chưa hoàn tất trận đấu nào. Biểu đồ sẽ xuất hiện sau trận đầu tiên."
          />
        ) : (
          <div className="h-72 w-full sm:h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 12, right: 16, left: -8, bottom: 4 }}>
                <defs>
                  <linearGradient id="eloFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#E5E7EB" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#E5E7EB" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#23262E" vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke="#717680"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#23262E' }}
                />
                <YAxis
                  stroke="#717680"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  domain={['auto', 'auto']}
                  tickFormatter={(v) => String(Math.round(Number(v)))}
                />
                <ReferenceLine y={BASE_ELO} stroke="#4B5563" strokeDasharray="4 4" />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const p = payload[0].payload as ChartPoint;
                    return (
                      <div className="rounded-xl border border-border-bright bg-surface p-3 text-xs shadow-xl">
                        <p className="font-semibold text-white">
                          {p.index === 0 ? 'Điểm khởi đầu' : `Trận #${p.index} vs ${p.opponent ?? '—'}`}
                        </p>
                        {p.date && <p className="mt-0.5 text-slate-400">{p.date}</p>}
                        <p className="mt-1.5 font-mono text-sm font-bold text-accent-cyan">
                          {formatElo(p.elo)} Elo{' '}
                          <span className="text-[11px] font-normal text-slate-400">
                            ({formatEloExact(p.elo)})
                          </span>
                        </p>
                        {typeof p.delta === 'number' && (
                          <p
                            className={`mt-0.5 font-mono font-semibold ${
                              p.delta > 0 ? 'text-win' : p.delta < 0 ? 'text-loss' : 'text-amber-300'
                            }`}
                          >
                            Biến động: {formatEloDelta(p.delta, 2)}
                          </p>
                        )}
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="elo"
                  stroke="#F5F5F7"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#eloFill)"
                  activeDot={{ r: 5, fill: '#F5F5F7', stroke: '#090A0C', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Recent Match History */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-white sm:text-xl">
          Lịch sử trận đấu gần đây
        </h2>

        {matches.length === 0 ? (
          <EmptyState
            title="Chưa có lịch sử thi đấu"
            description="Các trận BO3 của người chơi này sẽ hiển thị tại đây."
          />
        ) : (
          <div className="space-y-3">
            {matches.map((item) => (
              <Link
                key={item.match.id}
                to={`/matches/${item.match.id}`}
                className="esports-card-hover flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`w-14 shrink-0 rounded-lg py-1.5 text-center text-xs font-bold ring-1 ${
                      item.outcome === 'WIN'
                        ? 'bg-win/15 text-win ring-win/30'
                        : item.outcome === 'LOSS'
                          ? 'bg-loss/15 text-loss ring-loss/30'
                          : 'bg-draw/15 text-amber-300 ring-draw/30'
                    }`}
                  >
                    {item.outcome === 'WIN' ? 'THẮNG' : item.outcome === 'LOSS' ? 'THUA' : 'HÒA'}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white">
                      vs <span className="text-accent-cyan">{item.opponent.nickname}</span>
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
                      <Calendar className="h-3 w-3" />
                      {formatDateTimeVi(item.match.played_at)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-5 sm:justify-end">
                  <div className="rounded-lg border border-border bg-canvas/80 px-3 py-1.5 font-mono text-sm font-bold">
                    {item.playerScore} – {item.opponentScore}
                  </div>
                  <div className="min-w-[82px] text-right font-mono">
                    <p
                      className={`text-sm font-bold ${
                        item.eloChange > 0
                          ? 'text-win'
                          : item.eloChange < 0
                            ? 'text-loss'
                            : 'text-amber-300'
                      }`}
                    >
                      {formatEloDelta(item.eloChange)} Elo
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {formatElo(item.eloBefore)} → {formatElo(item.eloAfter)}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
