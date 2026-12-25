import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BASE_ELO,
  K_FACTOR,
  calculateMatchElo,
  recalculateAllRatings,
} from '@/lib/elo';
import {
  determineRoundResult,
  evaluateBO3Match,
  parseSolveTimeInput,
} from '@/lib/matchRules';
import type { RoundInput } from '@/types/database';

const SCRAMBLE = "R U R' U' F' U F";

function makeRound(
  roundNumber: number,
  statusA: 'OK' | 'DNF',
  timeA: number | null,
  statusB: 'OK' | 'DNF',
  timeB: number | null,
  scramble = SCRAMBLE
): RoundInput {
  return {
    round_number: roundNumber,
    scramble,
    status_a: statusA,
    time_a: timeA,
    status_b: statusB,
    time_b: timeB,
  };
}

describe('CUBE ELO — Rating System', () => {
  it('1. Both players start at 1000 Elo with K = 32', () => {
    expect(BASE_ELO).toBe(1000);
    expect(K_FACTOR).toBe(32);

    const replay = recalculateAllRatings(
      [
        { id: 'a', nickname: 'Alice' },
        { id: 'b', nickname: 'Bob' },
      ],
      []
    );
    expect(replay.players.get('a')?.elo).toBe(1000);
    expect(replay.players.get('b')?.elo).toBe(1000);
    expect(replay.players.get('a')?.matches_played).toBe(0);
    expect(replay.history).toHaveLength(0);
  });

  it('2. Equal-rated players: winner gains +16 and loser loses -16', () => {
    const res = calculateMatchElo(1000, 1000, 'A');
    expect(res.expectedA).toBeCloseTo(0.5, 10);
    expect(res.expectedB).toBeCloseTo(0.5, 10);
    expect(res.deltaA).toBeCloseTo(16, 10);
    expect(res.deltaB).toBeCloseTo(-16, 10);
    expect(res.eloAfterA).toBeCloseTo(1016, 10);
    expect(res.eloAfterB).toBeCloseTo(984, 10);
  });

  it('3. Higher-rated player loses more Elo against lower-rated opponent than higher-rated', () => {
    const loseToLower = calculateMatchElo(1200, 900, 'B');
    const loseToHigher = calculateMatchElo(1200, 1500, 'B');
    expect(loseToLower.deltaA).toBeLessThan(loseToHigher.deltaA);
    expect(loseToLower.deltaA).toBeLessThan(-16);
    expect(loseToHigher.deltaA).toBeGreaterThan(-16);
  });

  it('4. Lower-rated player gains more Elo when beating higher-rated opponent', () => {
    const upsetWin = calculateMatchElo(900, 1200, 'A');
    const expectedWin = calculateMatchElo(1200, 900, 'A');
    expect(upsetWin.deltaA).toBeGreaterThan(expectedWin.deltaA);
    expect(upsetWin.deltaA).toBeGreaterThan(16);
    expect(expectedWin.deltaA).toBeLessThan(16);
  });

  it('10. Drawn matches give both players a score of 0.5', () => {
    const equalDraw = calculateMatchElo(1000, 1000, 'DRAW');
    expect(equalDraw.scoreA).toBe(0.5);
    expect(equalDraw.scoreB).toBe(0.5);
    expect(equalDraw.deltaA).toBe(0);
    expect(equalDraw.deltaB).toBe(0);

    // Unequal draw transfers Elo from favorite to underdog
    const unequalDraw = calculateMatchElo(1200, 1000, 'DRAW');
    expect(unequalDraw.scoreA).toBe(0.5);
    expect(unequalDraw.scoreB).toBe(0.5);
    expect(unequalDraw.deltaA).toBeLessThan(0);
    expect(unequalDraw.deltaB).toBeGreaterThan(0);
    expect(unequalDraw.deltaA + unequalDraw.deltaB).toBe(0);
  });

  it('14. Elo changes for both players always sum to exactly zero', () => {
    const cases: Array<[number, number, 'A' | 'B' | 'DRAW']> = [
      [1000, 1000, 'A'],
      [1234.56, 876.12, 'B'],
      [999.99, 1000.01, 'DRAW'],
      [50, 1450, 'A'],
      [-25.5, 10, 'B'],
    ];
    for (const [rA, rB, side] of cases) {
      const res = calculateMatchElo(rA, rB, side);
      expect(res.deltaA + res.deltaB).toBe(0);
    }
  });

  it('allows negative Elo without clamping', () => {
    const res = calculateMatchElo(5, 1000, 'B');
    expect(res.eloAfterA).toBeLessThan(5);

    const low = calculateMatchElo(-10, 500, 'B');
    expect(low.eloAfterA).toBeLessThan(-10);
  });

  it('keeps full internal decimal precision', () => {
    const res = calculateMatchElo(1123.45, 987.65, 'A');
    expect(Number.isInteger(res.deltaA)).toBe(false);
    expect(res.eloAfterA).toBe(res.eloBeforeA + res.deltaA);
  });
});

describe('CUBE ELO — BO3 Match Rules', () => {
  it('5. A valid time beats DNF', () => {
    expect(determineRoundResult('OK', 15.23, 'DNF', null)).toBe('A_WIN');
    expect(determineRoundResult('DNF', null, 'OK', 99.99)).toBe('B_WIN');
  });

  it('6. Two DNFs produce a drawn round', () => {
    expect(determineRoundResult('DNF', null, 'DNF', null)).toBe('DRAW');
  });

  it('7. Equal valid times produce a drawn round', () => {
    expect(determineRoundResult('OK', 8.45, 'OK', 8.45)).toBe('DRAW');
    expect(determineRoundResult('OK', 12.1, 'OK', 12.1)).toBe('DRAW');
  });

  it('8. A player winning 2 rounds ends the match immediately (2-0 and 2-1)', () => {
    const win20 = evaluateBO3Match([
      makeRound(1, 'OK', 8.1, 'OK', 9.2),
      makeRound(2, 'OK', 7.9, 'DNF', null),
    ]);
    expect(win20.valid).toBe(true);
    expect(win20.isComplete).toBe(true);
    expect(win20.needsNextRound).toBe(false);
    expect(win20.scoreA).toBe(2);
    expect(win20.scoreB).toBe(0);
    expect(win20.winnerSide).toBe('A');

    // Trying to add round 3 after 2-0 MUST be rejected
    const invalidExtraRound = evaluateBO3Match([
      makeRound(1, 'OK', 8.1, 'OK', 9.2),
      makeRound(2, 'OK', 7.9, 'OK', 9.0),
      makeRound(3, 'OK', 10.0, 'OK', 8.5),
    ]);
    expect(invalidExtraRound.valid).toBe(false);
    expect(invalidExtraRound.isComplete).toBe(false);

    // 2-1 valid match
    const win21 = evaluateBO3Match([
      makeRound(1, 'OK', 8.1, 'OK', 9.2),
      makeRound(2, 'OK', 9.5, 'OK', 8.4),
      makeRound(3, 'OK', 10.1, 'OK', 8.2),
    ]);
    expect(win21.valid).toBe(true);
    expect(win21.isComplete).toBe(true);
    expect(win21.scoreA).toBe(1);
    expect(win21.scoreB).toBe(2);
    expect(win21.winnerSide).toBe('B');
  });

  it('9. After 3 rounds with neither player reaching 2 wins, match is a DRAW (1-1, 1-0, 0-0)', () => {
    // 1-1 with drawn round 3
    const draw11 = evaluateBO3Match([
      makeRound(1, 'OK', 8.0, 'OK', 9.0),
      makeRound(2, 'OK', 9.0, 'OK', 8.0),
      makeRound(3, 'OK', 8.5, 'OK', 8.5),
    ]);
    expect(draw11.valid).toBe(true);
    expect(draw11.isComplete).toBe(true);
    expect(draw11.scoreA).toBe(1);
    expect(draw11.scoreB).toBe(1);
    expect(draw11.winnerSide).toBe('DRAW');

    // 1-0 with two drawn rounds -> STILL A DRAW!
    const draw10 = evaluateBO3Match([
      makeRound(1, 'OK', 8.0, 'OK', 9.0),
      makeRound(2, 'DNF', null, 'DNF', null),
      makeRound(3, 'OK', 8.88, 'OK', 8.88),
    ]);
    expect(draw10.valid).toBe(true);
    expect(draw10.isComplete).toBe(true);
    expect(draw10.scoreA).toBe(1);
    expect(draw10.scoreB).toBe(0);
    expect(draw10.winnerSide).toBe('DRAW');

    // 0-0 with three drawn rounds
    const draw00 = evaluateBO3Match([
      makeRound(1, 'DNF', null, 'DNF', null),
      makeRound(2, 'OK', 10.0, 'OK', 10.0),
      makeRound(3, 'DNF', null, 'DNF', null),
    ]);
    expect(draw00.valid).toBe(true);
    expect(draw00.isComplete).toBe(true);
    expect(draw00.scoreA).toBe(0);
    expect(draw00.scoreB).toBe(0);
    expect(draw00.winnerSide).toBe('DRAW');
  });

  it('rejects incomplete matches and invalid inputs (missing scramble, bad decimals, DNF with time)', () => {
    // 1-1 after 2 rounds requires round 3
    const incomplete = evaluateBO3Match([
      makeRound(1, 'OK', 8.0, 'OK', 9.0),
      makeRound(2, 'OK', 9.0, 'OK', 8.0),
    ]);
    expect(incomplete.isComplete).toBe(false);
    expect(incomplete.needsNextRound).toBe(true);

    // Missing scramble
    const noScramble = evaluateBO3Match([
      makeRound(1, 'OK', 8.0, 'OK', 9.0, '   '),
      makeRound(2, 'OK', 8.0, 'OK', 9.0),
    ]);
    expect(noScramble.valid).toBe(false);

    // DNF carrying numeric time
    const dnfWithTime = evaluateBO3Match([
      makeRound(1, 'DNF', 12.0, 'OK', 9.0),
      makeRound(2, 'OK', 9.0, 'OK', 8.0),
    ]);
    expect(dnfWithTime.valid).toBe(false);

    // Time parsing edge cases
    expect(parseSolveTimeInput('8.45')).toEqual({ valid: true, value: 8.45 });
    expect(parseSolveTimeInput('8,45')).toEqual({ valid: true, value: 8.45 });
    expect(parseSolveTimeInput('0').valid).toBe(false);
    expect(parseSolveTimeInput('-5.2').valid).toBe(false);
    expect(parseSolveTimeInput('8.456').valid).toBe(false);
    expect(parseSolveTimeInput('abc').valid).toBe(false);
    expect(parseSolveTimeInput('').valid).toBe(false);
  });
});

describe('CUBE ELO — Historical Match Edit & Delete Recalculation', () => {
  const players = [
    { id: 'a', nickname: 'Alice' },
    { id: 'b', nickname: 'Bob' },
    { id: 'c', nickname: 'Charlie' },
  ];

  const match1 = {
    id: 'm1',
    player_a_id: 'a',
    player_b_id: 'b',
    winner_id: 'a',
    played_at: '2026-01-01T10:00:00Z',
    created_at: '2026-01-01T10:05:00Z',
  };
  const match2 = {
    id: 'm2',
    player_a_id: 'a',
    player_b_id: 'c',
    winner_id: 'c',
    played_at: '2026-01-02T10:00:00Z',
    created_at: '2026-01-02T10:05:00Z',
  };
  const match3 = {
    id: 'm3',
    player_a_id: 'b',
    player_b_id: 'c',
    winner_id: 'b',
    played_at: '2026-01-03T10:00:00Z',
    created_at: '2026-01-03T10:05:00Z',
  };

  it('11. Editing an old match correctly recalculates all subsequent ratings and stats', () => {
    const before = recalculateAllRatings(players, [match1, match2, match3]);
    const editedMatch1 = { ...match1, winner_id: 'b' }; // Flip Alice vs Bob
    const after = recalculateAllRatings(players, [editedMatch1, match2, match3]);

    expect(after.players.get('a')?.elo).not.toBe(before.players.get('a')?.elo);
    expect(after.players.get('b')?.elo).not.toBe(before.players.get('b')?.elo);
    expect(after.players.get('c')?.elo).not.toBe(before.players.get('c')?.elo);

    // Total Elo in closed system must stay constant (3 * 1000 = 3000)
    const sumBefore =
      (before.players.get('a')?.elo ?? 0) +
      (before.players.get('b')?.elo ?? 0) +
      (before.players.get('c')?.elo ?? 0);
    const sumAfter =
      (after.players.get('a')?.elo ?? 0) +
      (after.players.get('b')?.elo ?? 0) +
      (after.players.get('c')?.elo ?? 0);
    expect(sumBefore).toBeCloseTo(3000, 10);
    expect(sumAfter).toBeCloseTo(3000, 10);

    // Stats updated properly
    expect(after.players.get('a')).toMatchObject({ wins: 0, losses: 2, draws: 0, matches_played: 2 });
    expect(after.players.get('b')).toMatchObject({ wins: 2, losses: 0, draws: 0, matches_played: 2 });

    // Match 2's elo_before for Alice must equal match 1's new elo_after for Alice
    const m1Alice = after.history.find((h) => h.match_id === 'm1' && h.player_id === 'a');
    const m2Alice = after.history.find((h) => h.match_id === 'm2' && h.player_id === 'a');
    expect(m2Alice?.elo_before).toBe(m1Alice?.elo_after);
  });

  it('12. Deleting an old match correctly recalculates all subsequent ratings and stats', () => {
    const withoutMatch1 = recalculateAllRatings(players, [match2, match3]);
    const freshExpectedM2 = calculateMatchElo(1000, 1000, 'B'); // Alice vs Charlie fresh
    const m2Alice = withoutMatch1.history.find((h) => h.match_id === 'm2' && h.player_id === 'a');
    expect(m2Alice?.elo_before).toBe(1000);
    expect(m2Alice?.elo_change).toBeCloseTo(freshExpectedM2.deltaA, 10);
    expect(withoutMatch1.players.get('a')).toMatchObject({
      wins: 0,
      losses: 1,
      draws: 0,
      matches_played: 1,
    });
    expect(withoutMatch1.history).toHaveLength(4); // 2 remaining matches * 2 players
  });
});

describe('CUBE ELO — Security & RLS Policy Enforcement (Static Audit)', () => {
  it('13. Public (anon) users cannot modify any tables; all writes require admin RPC', () => {
    const schemaSql = readFileSync(
      path.resolve(process.cwd(), 'supabase/migrations/001_initial_schema.sql'),
      'utf-8'
    );
    const rpcSql = readFileSync(
      path.resolve(process.cwd(), 'supabase/migrations/002_rpc_functions.sql'),
      'utf-8'
    );

    // RLS enabled on all 5 core tables
    for (const table of ['profiles', 'players', 'matches', 'match_rounds', 'elo_history']) {
      expect(schemaSql).toContain(`alter table public.${table} enable row level security;`);
      expect(schemaSql).toContain(
        `revoke insert, update, delete, truncate on table public.${table} from anon, authenticated;`
      );
    }

    // No public write policies exist
    expect(schemaSql.toLowerCase()).not.toContain('for insert');
    expect(schemaSql.toLowerCase()).not.toContain('for update');
    expect(schemaSql.toLowerCase()).not.toContain('for delete');

    // Every admin RPC enforces is_admin() and locks mutations with advisory lock
    expect(rpcSql).toContain('pg_advisory_xact_lock');
    expect(rpcSql).toContain('if not public.is_admin() then');
    expect(rpcSql).toContain('revoke all on function public._recalculate_all_ratings() from public, anon, authenticated;');
    expect(rpcSql).toContain('revoke all on function public.admin_create_match');
  });
});
