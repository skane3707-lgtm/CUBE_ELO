import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MatchFormWizard } from '@/components/MatchFormWizard';
import { EmptyState, ErrorBanner, LoadingState } from '@/components/StatusStates';
import { adminCreateMatch, fetchAllRankedPlayers } from '@/services/api';
import type { RankedPlayer, RoundInput } from '@/types/database';

function makeIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function AdminCreateMatchPage() {
  const navigate = useNavigate();
  const [players, setPlayers] = useState<RankedPlayer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // One idempotency key per match creation session prevents duplicate submissions
  const idempotencyKeyRef = useRef<string>(makeIdempotencyKey());

  useEffect(() => {
    fetchAllRankedPlayers()
      .then(setPlayers)
      .catch((err) => setError(err instanceof Error ? err.message : 'Không thể tải danh sách người chơi.'))
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (data: {
    playerAId: string;
    playerBId: string;
    playedAtIso: string;
    rounds: RoundInput[];
  }) => {
    const res = await adminCreateMatch({
      playerAId: data.playerAId,
      playerBId: data.playerBId,
      playedAt: data.playedAtIso,
      rounds: data.rounds,
      idempotencyKey: idempotencyKeyRef.current,
    });
    navigate(`/matches/${res.match_id}`, { replace: true });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
          Tạo trận đấu mới (BO3)
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Nhập kết quả đối đầu từng hiệp, xem trước thay đổi Elo và xác nhận lưu vào cơ sở dữ liệu.
        </p>
      </div>

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <LoadingState label="Đang tải danh sách người chơi..." />
      ) : players.length < 2 ? (
        <EmptyState
          title="Cần ít nhất 2 người chơi"
          description="Hãy thêm tối thiểu 2 người chơi tại trang Quản lý người chơi trước khi tạo trận đấu BO3."
          action={
            <Link to="/admin/players" className="btn-primary">
              Đi tới quản lý người chơi
            </Link>
          }
        />
      ) : (
        <MatchFormWizard mode="create" players={players} onSubmit={handleSubmit} />
      )}
    </div>
  );
}
