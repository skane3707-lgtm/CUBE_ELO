import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { MatchFormWizard } from '@/components/MatchFormWizard';
import { EmptyState, ErrorBanner, LoadingState } from '@/components/StatusStates';
import { adminUpdateMatch, fetchAllRankedPlayers, fetchMatchDetail } from '@/services/api';
import type { MatchWithDetails, RankedPlayer, RoundInput } from '@/types/database';

export function AdminEditMatchPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [players, setPlayers] = useState<RankedPlayer[]>([]);
  const [match, setMatch] = useState<MatchWithDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([fetchAllRankedPlayers(), fetchMatchDetail(id)])
      .then(([allPlayers, detail]) => {
        setPlayers(allPlayers);
        setMatch(detail);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu trận đấu.'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleSubmit = async (data: {
    playerAId: string;
    playerBId: string;
    playedAtIso: string;
    rounds: RoundInput[];
  }) => {
    if (!id) return;
    await adminUpdateMatch({
      matchId: id,
      playerAId: data.playerAId,
      playerBId: data.playerBId,
      playedAt: data.playedAtIso,
      rounds: data.rounds,
    });
    navigate(`/matches/${id}`, { replace: true });
  };

  return (
    <div className="space-y-6">
      <Link
        to="/admin/matches"
        className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-accent-cyan"
      >
        <ArrowLeft className="h-4 w-4" />
        Quay lại quản lý trận đấu
      </Link>

      <div>
        <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
          Chỉnh sửa trận đấu
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Cập nhật thông tin và hiệp đấu. Hệ thống sẽ tự động tính lại toàn bộ lịch sử Elo sau khi lưu.
        </p>
      </div>

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <LoadingState label="Đang tải dữ liệu trận đấu..." />
      ) : !match ? (
        <EmptyState
          title="Không tìm thấy trận đấu"
          description="Trận đấu này không tồn tại hoặc đã bị xóa."
        />
      ) : (
        <MatchFormWizard
          mode="edit"
          players={players}
          existingMatch={match}
          onSubmit={handleSubmit}
        />
      )}
    </div>
  );
}
