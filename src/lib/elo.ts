export const BASE_ELO = 1000;
export const K_FACTOR = 32;

export interface EloCalculationResult {
  eloBeforeA: number;
  eloBeforeB: number;
  expectedA: number;
  expectedB: number;
  scoreA: number;
  scoreB: number;
  deltaA: number;
  deltaB: number;
  eloAfterA: number;
  eloAfterB: number;
}

/**
 * Standard Elo expected score for Player A.
 * E_A = 1 / (1 + 10 ^ ((R_B - R_A) / 400))
 */
export function calculateExpectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
}

/**
 * Calculates Elo changes ONCE per completed match using ratings immediately before the match.
 * Keeps full floating-point precision internally; allows negative ratings.
 * Guarantees deltaA + deltaB === 0 exactly.
 */
export function calculateMatchElo(
  ratingA: number,
  ratingB: number,
  winnerSide: 'A' | 'B' | 'DRAW',
  kFactor: number = K_FACTOR
): EloCalculationResult {
  if (!Number.isFinite(ratingA) || !Number.isFinite(ratingB)) {
    throw new Error('Điểm Elo đầu vào không hợp lệ.');
  }

  const expectedA = calculateExpectedScore(ratingA, ratingB);
  const expectedB = 1 - expectedA;

  const scoreA = winnerSide === 'A' ? 1 : winnerSide === 'DRAW' ? 0.5 : 0;
  const scoreB = 1 - scoreA;

  const deltaA = kFactor * (scoreA - expectedA);
  // Explicit negation guarantees exact zero-sum in IEEE-754 floating-point arithmetic.
  const deltaB = deltaA === 0 ? 0 : -deltaA;

  return {
    eloBeforeA: ratingA,
    eloBeforeB: ratingB,
    expectedA,
    expectedB,
    scoreA,
    scoreB,
    deltaA,
    deltaB,
    eloAfterA: ratingA + deltaA,
    eloAfterB: ratingB + deltaB,
  };
}

export function calculateWinRate(wins: number, matchesPlayed: number): number {
  if (matchesPlayed <= 0) return 0;
  return (wins / matchesPlayed) * 100;
}

export interface ReplayPlayerState {
  id: string;
  nickname: string;
  elo: number;
  wins: number;
  losses: number;
  draws: number;
  matches_played: number;
}

export interface ReplayMatchInput {
  id: string;
  player_a_id: string;
  player_b_id: string;
  winner_id: string | null;
  played_at: string;
  created_at: string;
}

export interface ReplayEloHistoryRow {
  match_id: string;
  player_id: string;
  elo_before: number;
  elo_change: number;
  elo_after: number;
  created_at: string;
}

export interface ReplayResult {
  players: Map<string, ReplayPlayerState>;
  history: ReplayEloHistoryRow[];
}

/**
 * Deterministic chronological replay engine mirroring PostgreSQL `_recalculate_all_ratings()`.
 * Used for tests and offline verification of historical match edits/deletions.
 */
export function recalculateAllRatings(
  initialPlayers: Array<{ id: string; nickname: string }>,
  matches: ReplayMatchInput[]
): ReplayResult {
  const players = new Map<string, ReplayPlayerState>();
  for (const p of initialPlayers) {
    players.set(p.id, {
      id: p.id,
      nickname: p.nickname,
      elo: BASE_ELO,
      wins: 0,
      losses: 0,
      draws: 0,
      matches_played: 0,
    });
  }

  const ordered = [...matches].sort((a, b) => {
    const tA = new Date(a.played_at).getTime();
    const tB = new Date(b.played_at).getTime();
    if (tA !== tB) return tA - tB;
    const cA = new Date(a.created_at).getTime();
    const cB = new Date(b.created_at).getTime();
    if (cA !== cB) return cA - cB;
    return a.id.localeCompare(b.id);
  });

  const history: ReplayEloHistoryRow[] = [];

  for (const match of ordered) {
    const playerA = players.get(match.player_a_id);
    const playerB = players.get(match.player_b_id);
    if (!playerA || !playerB) {
      throw new Error(`Không tìm thấy người chơi cho trận đấu ${match.id}`);
    }
    if (playerA.id === playerB.id) {
      throw new Error('Người chơi không thể tự đấu với chính mình.');
    }

    const winnerSide: 'A' | 'B' | 'DRAW' =
      match.winner_id === null
        ? 'DRAW'
        : match.winner_id === match.player_a_id
          ? 'A'
          : match.winner_id === match.player_b_id
            ? 'B'
            : (() => {
                throw new Error(`winner_id không hợp lệ cho trận đấu ${match.id}`);
              })();

    const calc = calculateMatchElo(playerA.elo, playerB.elo, winnerSide);

    history.push(
      {
        match_id: match.id,
        player_id: playerA.id,
        elo_before: calc.eloBeforeA,
        elo_change: calc.deltaA,
        elo_after: calc.eloAfterA,
        created_at: match.played_at,
      },
      {
        match_id: match.id,
        player_id: playerB.id,
        elo_before: calc.eloBeforeB,
        elo_change: calc.deltaB,
        elo_after: calc.eloAfterB,
        created_at: match.played_at,
      }
    );

    playerA.elo = calc.eloAfterA;
    playerA.matches_played += 1;
    playerB.elo = calc.eloAfterB;
    playerB.matches_played += 1;

    if (winnerSide === 'A') {
      playerA.wins += 1;
      playerB.losses += 1;
    } else if (winnerSide === 'B') {
      playerB.wins += 1;
      playerA.losses += 1;
    } else {
      playerA.draws += 1;
      playerB.draws += 1;
    }
  }

  return { players, history };
}
