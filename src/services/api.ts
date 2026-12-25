import { calculateWinRate } from '@/lib/elo';
import { isSupabaseConfigured, requireSupabase } from '@/lib/supabase';
import type {
  EloHistoryEntry,
  MatchRound,
  MatchWithDetails,
  Player,
  PlayerMatchItem,
  RankedPlayer,
  RoundInput,
} from '@/types/database';

function mapDatabaseError(error: { message?: string; code?: string } | null): Error {
  if (!error) return new Error('Đã xảy ra lỗi không xác định.');
  const msg = error.message || '';
  if (error.code === '42501') {
    return new Error('Bạn không có quyền thực hiện thao tác này.');
  }
  if (error.code === '23505' && !msg.includes('đã tồn tại') && !msg.includes('đã được sử dụng')) {
    return new Error('Dữ liệu bị trùng lặp.');
  }
  return new Error(msg || 'Lỗi kết nối cơ sở dữ liệu.');
}

function attachRanking(players: Player[]): RankedPlayer[] {
  const sorted = [...players].sort((a, b) => {
    if (b.elo !== a.elo) return b.elo - a.elo;
    return a.nickname.localeCompare(b.nickname, 'vi');
  });

  return sorted.map((p, index) => ({
    ...p,
    rank: index + 1,
    win_rate: calculateWinRate(p.wins, p.matches_played),
  }));
}

export async function fetchOverviewStats(): Promise<{
  totalPlayers: number;
  totalMatches: number;
  topPlayers: RankedPlayer[];
  recentMatches: MatchWithDetails[];
}> {
  if (!isSupabaseConfigured) {
    return { totalPlayers: 0, totalMatches: 0, topPlayers: [], recentMatches: [] };
  }
  const client = requireSupabase();

  const [playersRes, matchesCountRes, recentMatchesRes] = await Promise.all([
    client.from('players').select('*').order('elo', { ascending: false }).order('nickname', { ascending: true }),
    client.from('matches').select('*', { count: 'exact', head: true }).eq('status', 'COMPLETED'),
    client
      .from('matches')
      .select(
        `
        *,
        player_a:players!matches_player_a_id_fkey(id, nickname),
        player_b:players!matches_player_b_id_fkey(id, nickname),
        elo_history(*)
      `
      )
      .eq('status', 'COMPLETED')
      .order('played_at', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(8),
  ]);

  if (playersRes.error) throw mapDatabaseError(playersRes.error);
  if (matchesCountRes.error) throw mapDatabaseError(matchesCountRes.error);
  if (recentMatchesRes.error) throw mapDatabaseError(recentMatchesRes.error);

  const ranked = attachRanking((playersRes.data || []) as Player[]);
  return {
    totalPlayers: ranked.length,
    totalMatches: matchesCountRes.count ?? 0,
    topPlayers: ranked,
    recentMatches: (recentMatchesRes.data || []) as MatchWithDetails[],
  };
}

export async function fetchAllRankedPlayers(): Promise<RankedPlayer[]> {
  if (!isSupabaseConfigured) return [];
  const client = requireSupabase();

  const { data, error } = await client
    .from('players')
    .select('*')
    .order('elo', { ascending: false })
    .order('nickname', { ascending: true });

  if (error) throw mapDatabaseError(error);
  return attachRanking((data || []) as Player[]);
}

export async function fetchPlayerProfile(playerId: string): Promise<{
  player: RankedPlayer | null;
  eloHistory: EloHistoryEntry[];
  matches: PlayerMatchItem[];
}> {
  if (!isSupabaseConfigured) {
    return { player: null, eloHistory: [], matches: [] };
  }
  const client = requireSupabase();

  const [allPlayersRes, historyRes, matchesRes] = await Promise.all([
    client.from('players').select('*').order('elo', { ascending: false }).order('nickname', { ascending: true }),
    client
      .from('elo_history')
      .select('*')
      .eq('player_id', playerId)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true }),
    client
      .from('matches')
      .select(
        `
        *,
        player_a:players!matches_player_a_id_fkey(id, nickname),
        player_b:players!matches_player_b_id_fkey(id, nickname),
        elo_history(*)
      `
      )
      .eq('status', 'COMPLETED')
      .or(`player_a_id.eq.${playerId},player_b_id.eq.${playerId}`)
      .order('played_at', { ascending: false })
      .order('created_at', { ascending: false }),
  ]);

  if (allPlayersRes.error) throw mapDatabaseError(allPlayersRes.error);
  if (historyRes.error) throw mapDatabaseError(historyRes.error);
  if (matchesRes.error) throw mapDatabaseError(matchesRes.error);

  const ranked = attachRanking((allPlayersRes.data || []) as Player[]);
  const player = ranked.find((p) => p.id === playerId) || null;

  const rawMatches = (matchesRes.data || []) as MatchWithDetails[];
  const items: PlayerMatchItem[] = rawMatches.map((m) => {
    const isPlayerA = m.player_a_id === playerId;
    const eloEntry = m.elo_history?.find((h) => h.player_id === playerId);
    const outcome: 'WIN' | 'LOSS' | 'DRAW' =
      m.winner_id === null ? 'DRAW' : m.winner_id === playerId ? 'WIN' : 'LOSS';
    return {
      match: m,
      isPlayerA,
      opponent: isPlayerA ? m.player_b : m.player_a,
      playerScore: isPlayerA ? m.score_a : m.score_b,
      opponentScore: isPlayerA ? m.score_b : m.score_a,
      outcome,
      eloBefore: eloEntry?.elo_before ?? 1000,
      eloChange: eloEntry?.elo_change ?? 0,
      eloAfter: eloEntry?.elo_after ?? 1000,
    };
  });

  // Sort Elo history strictly matching chronological order of matches
  const matchOrder = new Map<string, { playedAt: number; createdAt: number; id: string }>();
  for (const m of rawMatches) {
    matchOrder.set(m.id, {
      playedAt: new Date(m.played_at).getTime(),
      createdAt: new Date(m.created_at).getTime(),
      id: m.id,
    });
  }

  const sortedHistory = [...((historyRes.data || []) as EloHistoryEntry[])].sort((a, b) => {
    const mA = matchOrder.get(a.match_id);
    const mB = matchOrder.get(b.match_id);
    const tA = mA?.playedAt ?? new Date(a.created_at).getTime();
    const tB = mB?.playedAt ?? new Date(b.created_at).getTime();
    if (tA !== tB) return tA - tB;
    const cA = mA?.createdAt ?? 0;
    const cB = mB?.createdAt ?? 0;
    if (cA !== cB) return cA - cB;
    return a.match_id.localeCompare(b.match_id);
  });

  return { player, eloHistory: sortedHistory, matches: items };
}

export async function fetchAllMatches(): Promise<MatchWithDetails[]> {
  if (!isSupabaseConfigured) return [];
  const client = requireSupabase();

  const { data, error } = await client
    .from('matches')
    .select(
      `
      *,
      player_a:players!matches_player_a_id_fkey(id, nickname),
      player_b:players!matches_player_b_id_fkey(id, nickname),
      elo_history(*)
    `
    )
    .eq('status', 'COMPLETED')
    .order('played_at', { ascending: false })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false });

  if (error) throw mapDatabaseError(error);
  return (data || []) as MatchWithDetails[];
}

export async function fetchMatchDetail(matchId: string): Promise<MatchWithDetails | null> {
  if (!isSupabaseConfigured) return null;
  const client = requireSupabase();

  const [matchRes, roundsRes] = await Promise.all([
    client
      .from('matches')
      .select(
        `
        *,
        player_a:players!matches_player_a_id_fkey(id, nickname),
        player_b:players!matches_player_b_id_fkey(id, nickname),
        elo_history(*)
      `
      )
      .eq('id', matchId)
      .maybeSingle(),
    client
      .from('match_rounds')
      .select('*')
      .eq('match_id', matchId)
      .order('round_number', { ascending: true }),
  ]);

  if (matchRes.error) throw mapDatabaseError(matchRes.error);
  if (roundsRes.error) throw mapDatabaseError(roundsRes.error);
  if (!matchRes.data) return null;

  return {
    ...(matchRes.data as MatchWithDetails),
    rounds: ((roundsRes.data || []) as MatchRound[]).map((r) => ({
      ...r,
      time_a: r.time_a === null ? null : Number(r.time_a),
      time_b: r.time_b === null ? null : Number(r.time_b),
    })),
  };
}

// -----------------------------------------------------------------------------
// ADMIN MUTATIONS — strictly executed through SECURITY DEFINER PostgreSQL RPCs
// -----------------------------------------------------------------------------

export async function adminCreatePlayer(nickname: string): Promise<Player> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('admin_create_player', {
    p_nickname: nickname.trim(),
  });
  if (error) throw mapDatabaseError(error);
  return data as Player;
}

export async function adminUpdatePlayerNickname(playerId: string, nickname: string): Promise<Player> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('admin_update_player_nickname', {
    p_player_id: playerId,
    p_nickname: nickname.trim(),
  });
  if (error) throw mapDatabaseError(error);
  return data as Player;
}

export async function adminDeletePlayer(playerId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('admin_delete_player', {
    p_player_id: playerId,
  });
  if (error) throw mapDatabaseError(error);
}

export interface CreateMatchPayload {
  playerAId: string;
  playerBId: string;
  playedAt: string;
  rounds: RoundInput[];
  idempotencyKey: string;
}

export async function adminCreateMatch(payload: CreateMatchPayload): Promise<{
  match_id: string;
  duplicate: boolean;
}> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('admin_create_match', {
    p_player_a_id: payload.playerAId,
    p_player_b_id: payload.playerBId,
    p_played_at: payload.playedAt,
    p_rounds: payload.rounds,
    p_idempotency_key: payload.idempotencyKey,
  });
  if (error) throw mapDatabaseError(error);
  return data as { match_id: string; duplicate: boolean };
}

export interface UpdateMatchPayload {
  matchId: string;
  playerAId: string;
  playerBId: string;
  playedAt: string;
  rounds: RoundInput[];
}

export async function adminUpdateMatch(payload: UpdateMatchPayload): Promise<{
  match_id: string;
}> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('admin_update_match', {
    p_match_id: payload.matchId,
    p_player_a_id: payload.playerAId,
    p_player_b_id: payload.playerBId,
    p_played_at: payload.playedAt,
    p_rounds: payload.rounds,
  });
  if (error) throw mapDatabaseError(error);
  return data as { match_id: string };
}

export async function adminDeleteMatch(matchId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('admin_delete_match', {
    p_match_id: matchId,
  });
  if (error) throw mapDatabaseError(error);
}

export async function adminRebuildAllRatings(): Promise<{
  rebuilt: boolean;
  players_count: number;
  matches_count: number;
}> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('admin_rebuild_all_ratings');
  if (error) throw mapDatabaseError(error);
  return data as { rebuilt: boolean; players_count: number; matches_count: number };
}
