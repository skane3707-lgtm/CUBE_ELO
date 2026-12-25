import type {
  EvaluatedRound,
  MatchWinnerSide,
  RoundInput,
  RoundResult,
  SolveStatus,
} from '@/types/database';

export const MAX_ROUNDS = 3;
export const WINS_REQUIRED = 2;

const TWO_DECIMAL_PATTERN = /^\d+(\.\d{1,2})?$/;

export interface ParsedTimeResult {
  valid: boolean;
  value: number | null;
  error?: string;
}

/**
 * Parses and validates a solve time string in seconds (up to 2 decimal places, strictly > 0).
 */
export function parseSolveTimeInput(raw: string): ParsedTimeResult {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) {
    return { valid: false, value: null, error: 'Vui lòng nhập thời gian hoàn thành.' };
  }
  if (!TWO_DECIMAL_PATTERN.test(trimmed)) {
    return {
      valid: false,
      value: null,
      error: 'Thời gian phải là số dương với tối đa 2 chữ số thập phân (ví dụ: 8.45).',
    };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num <= 0) {
    return { valid: false, value: null, error: 'Thời gian phải lớn hơn 0 giây.' };
  }
  if (num > 3600) {
    return { valid: false, value: null, error: 'Thời gian không được vượt quá 3600 giây.' };
  }
  // Keep clean 2-decimal number
  return { valid: true, value: Math.round(num * 100) / 100 };
}

/**
 * Determines the winner of a single round under custom BO3 head-to-head rules.
 * - DNF loses against any valid time.
 * - Two DNFs -> DRAW.
 * - Equal valid times -> DRAW (compared in integer centiseconds to avoid float issues).
 */
export function determineRoundResult(
  statusA: SolveStatus,
  timeA: number | null,
  statusB: SolveStatus,
  timeB: number | null
): RoundResult {
  if (statusA === 'DNF' && statusB === 'DNF') {
    return 'DRAW';
  }
  if (statusA === 'OK' && statusB === 'DNF') {
    return 'A_WIN';
  }
  if (statusA === 'DNF' && statusB === 'OK') {
    return 'B_WIN';
  }

  if (timeA === null || timeB === null || !Number.isFinite(timeA) || !Number.isFinite(timeB)) {
    throw new Error('Thời gian hợp lệ không được để trống khi trạng thái là OK.');
  }
  if (timeA <= 0 || timeB <= 0) {
    throw new Error('Thời gian giải phải lớn hơn 0 giây.');
  }

  const csA = Math.round(timeA * 100);
  const csB = Math.round(timeB * 100);
  if (csA < csB) return 'A_WIN';
  if (csB < csA) return 'B_WIN';
  return 'DRAW';
}

export interface BO3Evaluation {
  valid: boolean;
  isComplete: boolean;
  needsNextRound: boolean;
  scoreA: number;
  scoreB: number;
  winnerSide: MatchWinnerSide | null;
  evaluatedRounds: EvaluatedRound[];
  errors: string[];
}

export function validateSingleRound(round: RoundInput): string[] {
  const errors: string[] = [];
  const prefix = `Hiệp ${round.round_number}: `;

  if (!round.scramble || round.scramble.trim().length === 0) {
    errors.push(`${prefix}Scramble không được để trống.`);
  } else if (round.scramble.trim().length > 500) {
    errors.push(`${prefix}Scramble quá dài (tối đa 500 ký tự).`);
  }

  if (round.status_a === 'DNF') {
    if (round.time_a !== null) {
      errors.push(`${prefix}Người chơi A đang chọn DNF nên không được có thời gian.`);
    }
  } else if (round.status_a === 'OK') {
    if (round.time_a === null || !Number.isFinite(round.time_a) || round.time_a <= 0) {
      errors.push(`${prefix}Thiếu thời gian hợp lệ của Người chơi A.`);
    } else if (round.time_a > 3600) {
      errors.push(`${prefix}Thời gian của Người chơi A vượt quá giới hạn 3600 giây.`);
    } else if (Math.abs(round.time_a * 100 - Math.round(round.time_a * 100)) > 1e-6) {
      errors.push(`${prefix}Thời gian của Người chơi A chỉ được tối đa 2 chữ số thập phân.`);
    }
  } else {
    errors.push(`${prefix}Trạng thái của Người chơi A không hợp lệ.`);
  }

  if (round.status_b === 'DNF') {
    if (round.time_b !== null) {
      errors.push(`${prefix}Người chơi B đang chọn DNF nên không được có thời gian.`);
    }
  } else if (round.status_b === 'OK') {
    if (round.time_b === null || !Number.isFinite(round.time_b) || round.time_b <= 0) {
      errors.push(`${prefix}Thiếu thời gian hợp lệ của Người chơi B.`);
    } else if (round.time_b > 3600) {
      errors.push(`${prefix}Thời gian của Người chơi B vượt quá giới hạn 3600 giây.`);
    } else if (Math.abs(round.time_b * 100 - Math.round(round.time_b * 100)) > 1e-6) {
      errors.push(`${prefix}Thời gian của Người chơi B chỉ được tối đa 2 chữ số thập phân.`);
    }
  } else {
    errors.push(`${prefix}Trạng thái của Người chơi B không hợp lệ.`);
  }

  return errors;
}

/**
 * Evaluates a sequence of 1..3 rounds under the custom BO3 rules:
 * - First to 2 round wins wins immediately (extra rounds are invalid).
 * - Drawn rounds do NOT count as round wins.
 * - After 3 rounds, if neither player reached 2 wins, the match is a DRAW
 *   (even if score is 1-0 with two drawn rounds).
 */
export function evaluateBO3Match(rounds: RoundInput[]): BO3Evaluation {
  const errors: string[] = [];
  const evaluatedRounds: EvaluatedRound[] = [];
  let scoreA = 0;
  let scoreB = 0;

  if (rounds.length === 0) {
    return {
      valid: false,
      isComplete: false,
      needsNextRound: true,
      scoreA: 0,
      scoreB: 0,
      winnerSide: null,
      evaluatedRounds: [],
      errors: ['Cần nhập ít nhất Hiệp 1.'],
    };
  }

  if (rounds.length > MAX_ROUNDS) {
    errors.push(`Trận đấu BO3 tối đa ${MAX_ROUNDS} hiệp.`);
  }

  for (let i = 0; i < rounds.length; i++) {
    const round = rounds[i];
    if (round.round_number !== i + 1) {
      errors.push(`Số thứ tự hiệp không hợp lệ (kỳ vọng hiệp ${i + 1}).`);
    }

    if (scoreA === WINS_REQUIRED || scoreB === WINS_REQUIRED) {
      errors.push(
        `Không thể tiếp tục hiệp ${i + 1} vì đã có người chơi đạt ${WINS_REQUIRED} hiệp thắng.`
      );
      break;
    }

    const roundErrors = validateSingleRound(round);
    if (roundErrors.length > 0) {
      errors.push(...roundErrors);
      continue;
    }

    const result = determineRoundResult(round.status_a, round.time_a, round.status_b, round.time_b);
    if (result === 'A_WIN') scoreA += 1;
    if (result === 'B_WIN') scoreB += 1;

    evaluatedRounds.push({
      ...round,
      scramble: round.scramble.trim(),
      result,
    });
  }

  const hasWinner = scoreA === WINS_REQUIRED || scoreB === WINS_REQUIRED;
  const reachedMaxRounds = rounds.length === MAX_ROUNDS && evaluatedRounds.length === MAX_ROUNDS;
  const isComplete = errors.length === 0 && (hasWinner || reachedMaxRounds);
  const needsNextRound =
    errors.length === 0 && !hasWinner && evaluatedRounds.length < MAX_ROUNDS;

  let winnerSide: MatchWinnerSide | null = null;
  if (isComplete) {
    if (scoreA === WINS_REQUIRED) winnerSide = 'A';
    else if (scoreB === WINS_REQUIRED) winnerSide = 'B';
    else winnerSide = 'DRAW';
  }

  return {
    valid: errors.length === 0,
    isComplete,
    needsNextRound,
    scoreA,
    scoreB,
    winnerSide,
    evaluatedRounds,
    errors,
  };
}
