import type { SolveStatus } from '@/types/database';

/**
 * Formats an Elo rating for display (rounded to nearest integer).
 * Full decimal precision is always preserved internally and in the database.
 */
export function formatElo(elo: number): string {
  return Math.round(elo).toLocaleString('vi-VN');
}

/**
 * Formats an Elo rating change with explicit sign (+16, -16, 0).
 */
export function formatEloDelta(delta: number, decimals = 0): string {
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(delta * factor) / factor;
  const normalized = Object.is(rounded, -0) ? 0 : rounded;
  if (normalized > 0) {
    return `+${decimals > 0 ? normalized.toFixed(decimals) : normalized}`;
  }
  return decimals > 0 ? normalized.toFixed(decimals) : `${normalized}`;
}

export function formatEloExact(elo: number): string {
  return elo.toFixed(2);
}

export function formatSolveTime(status: SolveStatus, time: number | null): string {
  if (status === 'DNF' || time === null) return 'DNF';
  return `${Number(time).toFixed(2)}s`;
}

export function formatWinRate(winRate: number): string {
  return `${winRate.toFixed(1)}%`;
}

export function formatDateTimeVi(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatDateVi(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function toLocalDateTimeInputValue(date: Date | string = new Date()): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
