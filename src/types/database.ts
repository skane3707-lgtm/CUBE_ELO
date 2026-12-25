export type SolveStatus = 'OK' | 'DNF';
export type RoundResult = 'A_WIN' | 'B_WIN' | 'DRAW';
export type MatchWinnerSide = 'A' | 'B' | 'DRAW';
export type MatchStatus = 'COMPLETED';
export type UserRole = 'ADMIN';

export interface Profile {
  id: string;
  role: UserRole;
  created_at: string;
}

export interface Player {
  id: string;
  nickname: string;
  elo: number;
  wins: number;
  losses: number;
  draws: number;
  matches_played: number;
  created_at: string;
}

export interface RankedPlayer extends Player {
  rank: number;
  win_rate: number;
}

export interface Match {
  id: string;
  player_a_id: string;
  player_b_id: string;
  winner_id: string | null;
  score_a: number;
  score_b: number;
  status: MatchStatus;
  played_at: string;
  created_by: string | null;
  idempotency_key: string | null;
  created_at: string;
}

export interface MatchRound {
  id: string;
  match_id: string;
  round_number: number;
  scramble: string;
  time_a: number | null;
  time_b: number | null;
  status_a: SolveStatus;
  status_b: SolveStatus;
  result: RoundResult;
}

export interface EloHistoryEntry {
  id: string;
  match_id: string;
  player_id: string;
  elo_before: number;
  elo_change: number;
  elo_after: number;
  created_at: string;
}

export interface RoundInput {
  round_number: number;
  scramble: string;
  time_a: number | null;
  time_b: number | null;
  status_a: SolveStatus;
  status_b: SolveStatus;
}

export interface EvaluatedRound extends RoundInput {
  result: RoundResult;
}

export interface MatchWithDetails extends Match {
  player_a: Pick<Player, 'id' | 'nickname'>;
  player_b: Pick<Player, 'id' | 'nickname'>;
  elo_history: EloHistoryEntry[];
  rounds?: MatchRound[];
}

export interface PlayerMatchItem {
  match: MatchWithDetails;
  isPlayerA: boolean;
  opponent: Pick<Player, 'id' | 'nickname'>;
  playerScore: number;
  opponentScore: number;
  outcome: 'WIN' | 'LOSS' | 'DRAW';
  eloBefore: number;
  eloChange: number;
  eloAfter: number;
}
