import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Dices,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import { calculateMatchElo } from '@/lib/elo';
import {
  formatElo,
  formatEloDelta,
  formatEloExact,
  formatSolveTime,
  toLocalDateTimeInputValue,
} from '@/lib/format';
import { determineRoundResult, evaluateBO3Match, parseSolveTimeInput } from '@/lib/matchRules';
import { generate3x3Scramble } from '@/lib/scramble';
import type { MatchWithDetails, RankedPlayer, RoundInput, SolveStatus } from '@/types/database';

interface DraftRound {
  scramble: string;
  statusA: SolveStatus;
  timeTextA: string;
  statusB: SolveStatus;
  timeTextB: string;
}

const emptyRound = (): DraftRound => ({
  scramble: '',
  statusA: 'OK',
  timeTextA: '',
  statusB: 'OK',
  timeTextB: '',
});

function buildInitialDrafts(existing?: MatchWithDetails): DraftRound[] {
  if (!existing?.rounds?.length) return [emptyRound()];
  return existing.rounds.map((r) => ({
    scramble: r.scramble,
    statusA: r.status_a,
    timeTextA: r.status_a === 'OK' && r.time_a !== null ? Number(r.time_a).toFixed(2) : '',
    statusB: r.status_b,
    timeTextB: r.status_b === 'OK' && r.time_b !== null ? Number(r.time_b).toFixed(2) : '',
  }));
}

function parseDraftRound(draft: DraftRound, roundNumber: number): {
  round?: RoundInput;
  errors: string[];
} {
  const errors: string[] = [];
  if (!draft.scramble.trim()) {
    errors.push(`Hiệp ${roundNumber}: Vui lòng nhập scramble.`);
  }

  let timeA: number | null = null;
  if (draft.statusA === 'OK') {
    const parsedA = parseSolveTimeInput(draft.timeTextA);
    if (!parsedA.valid) errors.push(`Hiệp ${roundNumber} (Người chơi A): ${parsedA.error}`);
    else timeA = parsedA.value;
  }

  let timeB: number | null = null;
  if (draft.statusB === 'OK') {
    const parsedB = parseSolveTimeInput(draft.timeTextB);
    if (!parsedB.valid) errors.push(`Hiệp ${roundNumber} (Người chơi B): ${parsedB.error}`);
    else timeB = parsedB.value;
  }

  if (errors.length > 0) return { errors };
  return {
    errors: [],
    round: {
      round_number: roundNumber,
      scramble: draft.scramble.trim(),
      status_a: draft.statusA,
      time_a: draft.statusA === 'DNF' ? null : timeA,
      status_b: draft.statusB,
      time_b: draft.statusB === 'DNF' ? null : timeB,
    },
  };
}

export function MatchFormWizard({
  mode,
  players,
  existingMatch,
  onSubmit,
}: {
  mode: 'create' | 'edit';
  players: RankedPlayer[];
  existingMatch?: MatchWithDetails;
  onSubmit: (data: {
    playerAId: string;
    playerBId: string;
    playedAtIso: string;
    rounds: RoundInput[];
  }) => Promise<void>;
}) {
  const [step, setStep] = useState<number>(1);
  const [playerAId, setPlayerAId] = useState(existingMatch?.player_a_id ?? '');
  const [playerBId, setPlayerBId] = useState(existingMatch?.player_b_id ?? '');
  const [playedAtLocal, setPlayedAtLocal] = useState(
    toLocalDateTimeInputValue(existingMatch?.played_at ?? new Date())
  );
  const [drafts, setDrafts] = useState<DraftRound[]>(() => buildInitialDrafts(existingMatch));
  const [confirmed, setConfirmed] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const playerA = players.find((p) => p.id === playerAId) || null;
  const playerB = players.find((p) => p.id === playerBId) || null;

  // Baseline Elo ratings for preview
  const previewEloA = useMemo(() => {
    if (mode === 'edit' && existingMatch && playerAId === existingMatch.player_a_id) {
      return (
        existingMatch.elo_history?.find((h) => h.player_id === existingMatch.player_a_id)?.elo_before ??
        playerA?.elo ??
        1000
      );
    }
    return playerA?.elo ?? 1000;
  }, [mode, existingMatch, playerAId, playerA]);

  const previewEloB = useMemo(() => {
    if (mode === 'edit' && existingMatch && playerBId === existingMatch.player_b_id) {
      return (
        existingMatch.elo_history?.find((h) => h.player_id === existingMatch.player_b_id)?.elo_before ??
        playerB?.elo ??
        1000
      );
    }
    return playerB?.elo ?? 1000;
  }, [mode, existingMatch, playerBId, playerB]);

  // Live evaluation of entered rounds
  const parsedState = useMemo(() => {
    const validRounds: RoundInput[] = [];
    const roundErrors: string[] = [];
    for (let i = 0; i < drafts.length; i++) {
      const res = parseDraftRound(drafts[i], i + 1);
      if (res.round) validRounds.push(res.round);
      else roundErrors.push(...res.errors);
    }
    const evaluation = validRounds.length > 0 ? evaluateBO3Match(validRounds) : null;
    return { validRounds, roundErrors, evaluation };
  }, [drafts]);

  const eloPreview = useMemo(() => {
    if (!parsedState.evaluation?.isComplete || !parsedState.evaluation.winnerSide) return null;
    return calculateMatchElo(previewEloA, previewEloB, parsedState.evaluation.winnerSide);
  }, [parsedState.evaluation, previewEloA, previewEloB]);

  const updateDraft = (index: number, patch: Partial<DraftRound>) => {
    setDrafts((prev) => prev.map((d, i) => (i === index ? { ...d, ...patch } : d)));
    setConfirmed(false);
    setStepError(null);
  };

  const handleGenerateScramble = (index: number) => {
    updateDraft(index, { scramble: generate3x3Scramble(20) });
  };

  // Validate Step 1
  const goToRoundStep = () => {
    setStepError(null);
    if (!playerAId || !playerBId) {
      setStepError('Vui lòng chọn đầy đủ Người chơi A và Người chơi B.');
      return;
    }
    if (playerAId === playerBId) {
      setStepError('Một người chơi không thể tự thi đấu với chính mình.');
      return;
    }
    if (!playedAtLocal || Number.isNaN(new Date(playedAtLocal).getTime())) {
      setStepError('Vui lòng chọn ngày giờ thi đấu hợp lệ.');
      return;
    }
    setStep(2);
  };

  // Progress through Round 1 -> Round 2 -> optional Round 3 -> Preview
  const handleAdvanceRound = () => {
    setStepError(null);
    // Validate current visible rounds
    const nextRounds: RoundInput[] = [];
    for (let i = 0; i < drafts.length; i++) {
      const res = parseDraftRound(drafts[i], i + 1);
      if (res.errors.length > 0 || !res.round) {
        setStepError(res.errors[0] || `Hiệp ${i + 1} chưa hợp lệ.`);
        return;
      }
      nextRounds.push(res.round);
    }

    const evaluation = evaluateBO3Match(nextRounds);
    if (!evaluation.valid) {
      setStepError(evaluation.errors[0]);
      return;
    }

    if (evaluation.isComplete) {
      // Someone reached 2 wins or all 3 rounds completed -> proceed to result preview
      setStep(4);
      return;
    }

    if (evaluation.needsNextRound && drafts.length < 3) {
      // Automatically open next round only when neither player has 2 wins
      setDrafts((prev) => [...prev, emptyRound()]);
      setStep(3);
      return;
    }

    setStepError('Trận đấu chưa đủ điều kiện kết thúc.');
  };

  const handleTrimLastRound = () => {
    if (drafts.length > 1) {
      setDrafts((prev) => prev.slice(0, prev.length - 1));
      setConfirmed(false);
      setStepError(null);
    }
  };

  const handleFinalSubmit = async () => {
    if (!confirmed || submitting) return;
    if (parsedState.roundErrors.length > 0 || !parsedState.evaluation?.isComplete) {
      setStepError('Kết quả trận đấu BO3 chưa hợp lệ. Vui lòng kiểm tra lại.');
      return;
    }

    setSubmitting(true);
    setStepError(null);
    try {
      await onSubmit({
        playerAId,
        playerBId,
        playedAtIso: new Date(playedAtLocal).toISOString(),
        rounds: parsedState.validRounds,
      });
    } catch (err) {
      setStepError(err instanceof Error ? err.message : 'Lưu trận đấu thất bại.');
      setSubmitting(false);
    }
  };

  const STEPS = [
    { num: 1, label: 'Người chơi' },
    { num: 2, label: 'Hiệp 1' },
    { num: 3, label: 'Hiệp 2–3' },
    { num: 4, label: 'Kết quả' },
    { num: 5, label: 'Xem trước Elo' },
    { num: 6, label: 'Xác nhận' },
  ];

  // Auto-compute running score per round for display
  const roundResultsPreview = useMemo(() => {
    const out: Array<{ label: string; tone: string }> = [];
    let sA = 0;
    let sB = 0;
    for (let i = 0; i < drafts.length; i++) {
      const parsed = parseDraftRound(drafts[i], i + 1);
      if (!parsed.round) {
        out.push({ label: 'Chưa đủ dữ liệu', tone: 'text-slate-500' });
        continue;
      }
      const res = determineRoundResult(
        parsed.round.status_a,
        parsed.round.time_a,
        parsed.round.status_b,
        parsed.round.time_b
      );
      if (res === 'A_WIN') {
        sA += 1;
        out.push({ label: `${playerA?.nickname ?? 'A'} thắng hiệp (${sA}–${sB})`, tone: 'text-win' });
      } else if (res === 'B_WIN') {
        sB += 1;
        out.push({ label: `${playerB?.nickname ?? 'B'} thắng hiệp (${sA}–${sB})`, tone: 'text-win' });
      } else {
        out.push({ label: `Hòa hiệp (${sA}–${sB})`, tone: 'text-amber-300' });
      }
    }
    return { out, scoreA: sA, scoreB: sB };
  }, [drafts, playerA, playerB]);

  return (
    <div className="space-y-6">
      {/* Stepper */}
      <div className="esports-card overflow-x-auto p-3 sm:p-4">
        <div className="flex min-w-[520px] items-center justify-between gap-2">
          {STEPS.map((s) => {
            const active = step === s.num;
            const done = step > s.num;
            return (
              <div key={s.num} className="flex flex-1 items-center gap-2">
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold ${
                    active
                      ? 'bg-accent-cyan text-canvas shadow-glow'
                      : done
                        ? 'bg-win/20 text-win ring-1 ring-win/40'
                        : 'bg-canvas text-slate-500 ring-1 ring-border'
                  }`}
                >
                  {done ? <CheckCircle2 className="h-4 w-4" /> : s.num}
                </div>
                <span
                  className={`whitespace-nowrap text-xs font-semibold ${
                    active ? 'text-accent-cyan' : done ? 'text-slate-200' : 'text-slate-500'
                  }`}
                >
                  {s.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {mode === 'edit' && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-draw/35 bg-draw/10 p-4 text-xs text-amber-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <p>
            Bạn đang chỉnh sửa trận đấu lịch sử. Khi lưu thay đổi, hệ thống sẽ tự động{' '}
            <strong className="text-white">tính lại toàn bộ lịch sử Elo và thống kê Thắng/Thua/Hòa</strong>{' '}
            cho mọi trận đấu sau đó trong một giao dịch duy nhất.
          </p>
        </div>
      )}

      {stepError && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-loss/40 bg-loss/10 p-4 text-sm text-red-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-loss" />
          <p>{stepError}</p>
        </div>
      )}

      {/* STEP 1: Select Players & Date */}
      {step === 1 && (
        <div className="esports-card space-y-5 p-5 sm:p-6">
          <h2 className="font-display text-xl font-bold text-white">
            Bước 1: Chọn hai người chơi và ngày thi đấu
          </h2>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Người chơi A
              </label>
              <select
                value={playerAId}
                onChange={(e) => setPlayerAId(e.target.value)}
                className="input-field"
              >
                <option value="">-- Chọn Người chơi A --</option>
                {players.map((p) => (
                  <option key={p.id} value={p.id} disabled={p.id === playerBId}>
                    {p.nickname} (Elo: {formatElo(p.elo)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Người chơi B
              </label>
              <select
                value={playerBId}
                onChange={(e) => setPlayerBId(e.target.value)}
                className="input-field"
              >
                <option value="">-- Chọn Người chơi B --</option>
                {players.map((p) => (
                  <option key={p.id} value={p.id} disabled={p.id === playerAId}>
                    {p.nickname} (Elo: {formatElo(p.elo)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="max-w-sm">
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Ngày và giờ thi đấu
            </label>
            <input
              type="datetime-local"
              value={playedAtLocal}
              onChange={(e) => setPlayedAtLocal(e.target.value)}
              className="input-field"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button type="button" onClick={goToRoundStep} className="btn-primary">
              Tiếp tục nhập Hiệp 1 <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2 & 3: Enter Rounds */}
      {(step === 2 || step === 3) && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-bright bg-surface p-4">
            <div className="text-sm">
              <span className="font-bold text-white">{playerA?.nickname}</span>
              <span className="mx-3 rounded-lg bg-canvas px-3 py-1 font-mono font-extrabold text-accent-cyan">
                {roundResultsPreview.scoreA} – {roundResultsPreview.scoreB}
              </span>
              <span className="font-bold text-white">{playerB?.nickname}</span>
            </div>
            <span className="text-xs text-slate-400">
              Thể thức BO3 tùy chỉnh • Chạm 2 thắng • Tối đa 3 hiệp
            </span>
          </div>

          {drafts.map((draft, idx) => {
            const rNum = idx + 1;
            // If someone reached 2 wins before this round, disallow editing it
            const lockedOut =
              idx >= 2 &&
              parsedState.evaluation &&
              parsedState.evaluation.evaluatedRounds.length >= 2 &&
              (parsedState.evaluation.evaluatedRounds
                .slice(0, idx)
                .filter((r) => r.result === 'A_WIN').length === 2 ||
                parsedState.evaluation.evaluatedRounds
                  .slice(0, idx)
                  .filter((r) => r.result === 'B_WIN').length === 2);

            return (
              <div key={rNum} className="esports-card space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-lg bg-accent-cyan/15 px-3 py-1 font-display text-sm font-bold text-accent-cyan">
                      Hiệp {rNum}
                    </span>
                    <span className={`text-xs font-semibold ${roundResultsPreview.out[idx]?.tone}`}>
                      {roundResultsPreview.out[idx]?.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleGenerateScramble(idx)}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      <Dices className="h-3.5 w-3.5" />
                      Tạo scramble gợi ý
                    </button>
                    {idx === drafts.length - 1 && drafts.length > 1 && (
                      <button
                        type="button"
                        onClick={handleTrimLastRound}
                        className="rounded-lg border border-loss/30 bg-loss/10 px-2.5 py-1.5 text-xs font-semibold text-red-300 hover:bg-loss/20"
                      >
                        Bỏ hiệp này
                      </button>
                    )}
                  </div>
                </div>

                {lockedOut && (
                  <p className="text-xs font-semibold text-loss">
                    Đã có người thắng 2 hiệp trước hiệp này — vui lòng bấm "Bỏ hiệp này".
                  </p>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Scramble Hiệp {rNum} (bắt buộc)
                  </label>
                  <input
                    type="text"
                    value={draft.scramble}
                    onChange={(e) => updateDraft(idx, { scramble: e.target.value })}
                    placeholder="Ví dụ: R U R' F' R U R' U' R' F R2 U' R' U'"
                    className="input-field font-mono text-xs sm:text-sm"
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  {/* Player A Input */}
                  <div className="space-y-2 rounded-xl border border-border bg-canvas/60 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-white">
                        {playerA?.nickname ?? 'Người chơi A'}
                      </span>
                      <div className="flex rounded-lg border border-border bg-surface p-0.5 text-xs font-semibold">
                        <button
                          type="button"
                          onClick={() => updateDraft(idx, { statusA: 'OK' })}
                          className={`rounded-md px-2.5 py-1 ${
                            draft.statusA === 'OK'
                              ? 'bg-win/20 text-win'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          OK
                        </button>
                        <button
                          type="button"
                          onClick={() => updateDraft(idx, { statusA: 'DNF', timeTextA: '' })}
                          className={`rounded-md px-2.5 py-1 ${
                            draft.statusA === 'DNF'
                              ? 'bg-loss/25 text-loss'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          DNF
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      inputMode="decimal"
                      disabled={draft.statusA === 'DNF'}
                      value={draft.statusA === 'DNF' ? '' : draft.timeTextA}
                      onChange={(e) => updateDraft(idx, { timeTextA: e.target.value })}
                      placeholder={
                        draft.statusA === 'DNF' ? 'Đã chọn DNF' : 'Thời gian (giây, ví dụ 8.45)'
                      }
                      className="input-field font-mono"
                    />
                  </div>

                  {/* Player B Input */}
                  <div className="space-y-2 rounded-xl border border-border bg-canvas/60 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-white">
                        {playerB?.nickname ?? 'Người chơi B'}
                      </span>
                      <div className="flex rounded-lg border border-border bg-surface p-0.5 text-xs font-semibold">
                        <button
                          type="button"
                          onClick={() => updateDraft(idx, { statusB: 'OK' })}
                          className={`rounded-md px-2.5 py-1 ${
                            draft.statusB === 'OK'
                              ? 'bg-win/20 text-win'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          OK
                        </button>
                        <button
                          type="button"
                          onClick={() => updateDraft(idx, { statusB: 'DNF', timeTextB: '' })}
                          className={`rounded-md px-2.5 py-1 ${
                            draft.statusB === 'DNF'
                              ? 'bg-loss/25 text-loss'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          DNF
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      inputMode="decimal"
                      disabled={draft.statusB === 'DNF'}
                      value={draft.statusB === 'DNF' ? '' : draft.timeTextB}
                      onChange={(e) => updateDraft(idx, { timeTextB: e.target.value })}
                      placeholder={
                        draft.statusB === 'DNF' ? 'Đã chọn DNF' : 'Thời gian (giây, ví dụ 9.12)'
                      }
                      className="input-field font-mono"
                    />
                  </div>
                </div>
              </div>
            );
          })}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <button type="button" onClick={() => setStep(1)} className="btn-secondary">
              <ArrowLeft className="h-4 w-4" /> Quay lại Bước 1
            </button>
            <button type="button" onClick={handleAdvanceRound} className="btn-primary">
              {parsedState.evaluation?.isComplete
                ? 'Xem trước kết quả trận đấu'
                : drafts.length < 3
                  ? `Tiếp tục Hiệp ${drafts.length + 1}`
                  : 'Kiểm tra kết quả'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: Match Result Preview */}
      {step === 4 && parsedState.evaluation?.isComplete && (
        <div className="esports-card space-y-6 p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-accent-cyan" />
            <h2 className="font-display text-xl font-bold text-white">
              Bước 4: Xem trước kết quả BO3
            </h2>
          </div>

          <div className="rounded-2xl border border-accent-cyan/30 bg-canvas/85 p-6 text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
              Kết quả chung cuộc
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-4">
              <span className="font-display text-xl font-bold text-white sm:text-2xl">
                {playerA?.nickname}
              </span>
              <span className="rounded-xl border border-border-bright bg-surface px-5 py-2 font-mono text-3xl font-extrabold text-accent-cyan">
                {parsedState.evaluation.scoreA} – {parsedState.evaluation.scoreB}
              </span>
              <span className="font-display text-xl font-bold text-white sm:text-2xl">
                {playerB?.nickname}
              </span>
            </div>
            <p className="mt-3 text-sm font-semibold text-win">
              {parsedState.evaluation.winnerSide === 'DRAW' ? (
                <span className="text-amber-300">Trận đấu HÒA (không có người chơi đạt 2 hiệp thắng)</span>
              ) : parsedState.evaluation.winnerSide === 'A' ? (
                `${playerA?.nickname} giành chiến thắng`
              ) : (
                `${playerB?.nickname} giành chiến thắng`
              )}
            </p>
          </div>

          <div className="space-y-2.5">
            {parsedState.evaluation.evaluatedRounds.map((r) => (
              <div
                key={r.round_number}
                className="flex flex-col gap-2 rounded-xl border border-border bg-canvas/60 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase text-accent-cyan">
                    Hiệp {r.round_number}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-xs text-slate-400">{r.scramble}</p>
                </div>
                <div className="flex items-center gap-4 font-mono text-sm font-bold">
                  <span className={r.result === 'A_WIN' ? 'text-win' : r.status_a === 'DNF' ? 'text-loss' : 'text-slate-200'}>
                    {formatSolveTime(r.status_a, r.time_a)}
                  </span>
                  <span className="text-slate-600">vs</span>
                  <span className={r.result === 'B_WIN' ? 'text-win' : r.status_b === 'DNF' ? 'text-loss' : 'text-slate-200'}>
                    {formatSolveTime(r.status_b, r.time_b)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <button type="button" onClick={() => setStep(drafts.length > 1 ? 3 : 2)} className="btn-secondary">
              <ArrowLeft className="h-4 w-4" /> Chỉnh sửa hiệp đấu
            </button>
            <button type="button" onClick={() => setStep(5)} className="btn-primary">
              Xem trước tính toán Elo <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 5: Elo Calculation Preview */}
      {step === 5 && eloPreview && parsedState.evaluation?.isComplete && (
        <div className="esports-card space-y-6 p-5 sm:p-6">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Bước 5: Xem trước tính toán Elo (K = 32)
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {mode === 'edit'
                ? 'Dự tính theo Elo trước trận cũ; nếu đổi ngày thi đấu hoặc đối thủ, máy chủ sẽ tự động tính lại toàn bộ chuỗi trận theo đúng trình tự thời gian.'
                : 'Nếu ngày thi đấu sớm hơn các trận đã lưu, máy chủ sẽ tự động chèn đúng mốc thời gian và tính lại toàn bộ Elo.'}
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {/* Player A Elo Card */}
            <div className="space-y-3 rounded-2xl border border-border-bright bg-canvas/75 p-5">
              <p className="font-display text-lg font-bold text-white">{playerA?.nickname}</p>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-400">Elo hiện tại (trước trận)</span>
                  <span className="font-mono font-semibold text-white">
                    {formatElo(eloPreview.eloBeforeA)}{' '}
                    <span className="text-xs text-slate-500">({formatEloExact(eloPreview.eloBeforeA)})</span>
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Điểm kỳ vọng (E_A)</span>
                  <span className="font-mono text-slate-200">
                    {(eloPreview.expectedA * 100).toFixed(2)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Điểm trận đấu (S_A)</span>
                  <span className="font-mono font-semibold text-white">{eloPreview.scoreA}</span>
                </div>
                <div className="flex justify-between border-t border-border pt-2">
                  <span className="text-slate-300">Thay đổi Elo</span>
                  <span
                    className={`font-mono font-bold ${
                      eloPreview.deltaA > 0
                        ? 'text-win'
                        : eloPreview.deltaA < 0
                          ? 'text-loss'
                          : 'text-amber-300'
                    }`}
                  >
                    {formatEloDelta(eloPreview.deltaA, 2)} ({formatEloDelta(eloPreview.deltaA, 0)})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-semibold text-slate-200">Elo mới dự kiến</span>
                  <span className="font-mono text-lg font-extrabold text-accent-cyan">
                    {formatElo(eloPreview.eloAfterA)}
                  </span>
                </div>
              </div>
            </div>

            {/* Player B Elo Card */}
            <div className="space-y-3 rounded-2xl border border-border-bright bg-canvas/75 p-5">
              <p className="font-display text-lg font-bold text-white">{playerB?.nickname}</p>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-400">Elo hiện tại (trước trận)</span>
                  <span className="font-mono font-semibold text-white">
                    {formatElo(eloPreview.eloBeforeB)}{' '}
                    <span className="text-xs text-slate-500">({formatEloExact(eloPreview.eloBeforeB)})</span>
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Điểm kỳ vọng (E_B)</span>
                  <span className="font-mono text-slate-200">
                    {(eloPreview.expectedB * 100).toFixed(2)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Điểm trận đấu (S_B)</span>
                  <span className="font-mono font-semibold text-white">{eloPreview.scoreB}</span>
                </div>
                <div className="flex justify-between border-t border-border pt-2">
                  <span className="text-slate-300">Thay đổi Elo</span>
                  <span
                    className={`font-mono font-bold ${
                      eloPreview.deltaB > 0
                        ? 'text-win'
                        : eloPreview.deltaB < 0
                          ? 'text-loss'
                          : 'text-amber-300'
                    }`}
                  >
                    {formatEloDelta(eloPreview.deltaB, 2)} ({formatEloDelta(eloPreview.deltaB, 0)})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-semibold text-slate-200">Elo mới dự kiến</span>
                  <span className="font-mono text-lg font-extrabold text-accent-cyan">
                    {formatElo(eloPreview.eloAfterB)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-win/30 bg-win/10 px-4 py-3 text-center font-mono text-xs text-emerald-200">
            Kiểm tra tổng bằng 0: delta_A + delta_B = {(eloPreview.deltaA + eloPreview.deltaB).toFixed(6)}
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <button type="button" onClick={() => setStep(4)} className="btn-secondary">
              <ArrowLeft className="h-4 w-4" /> Quay lại kết quả
            </button>
            <button type="button" onClick={() => setStep(6)} className="btn-primary">
              Tiếp tục xác nhận <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 6: Admin Confirmation */}
      {step === 6 && eloPreview && parsedState.evaluation?.isComplete && (
        <div className="esports-card space-y-5 p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-6 w-6 text-accent-cyan" />
            <h2 className="font-display text-xl font-bold text-white">
              Bước 6: Xác nhận kết quả trận đấu
            </h2>
          </div>

          <div className="rounded-2xl border border-border-bright bg-canvas/75 p-5 text-sm leading-relaxed text-slate-300">
            <p>
              <strong className="text-white">{playerA?.nickname}</strong>{' '}
              <span className="font-mono font-bold text-accent-cyan">
                {parsedState.evaluation.scoreA} – {parsedState.evaluation.scoreB}
              </span>{' '}
              <strong className="text-white">{playerB?.nickname}</strong>
            </p>
            <p className="mt-2">
              Biến động Elo dự kiến:{' '}
              <span className="font-mono font-semibold text-white">
                {playerA?.nickname} ({formatEloDelta(eloPreview.deltaA, 2)})
              </span>{' '}
              •{' '}
              <span className="font-mono font-semibold text-white">
                {playerB?.nickname} ({formatEloDelta(eloPreview.deltaB, 2)})
              </span>
            </p>
            <p className="mt-2 text-xs text-slate-400">
              Hệ thống sẽ lưu toàn bộ hiệp đấu và tính lại Elo an toàn trong một giao dịch PostgreSQL có khóa đồng thời (advisory lock).
            </p>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface-elevated p-4 text-sm text-slate-200">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-border accent-accent-cyan"
            />
            <span>
              Tôi xác nhận toàn bộ scramble, thời gian giải, trạng thái DNF và kết quả trận đấu BO3 trên là chính xác.
            </span>
          </label>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <button type="button" onClick={() => setStep(5)} disabled={submitting} className="btn-secondary">
              <ArrowLeft className="h-4 w-4" /> Quay lại xem trước Elo
            </button>
            <button
              type="button"
              onClick={handleFinalSubmit}
              disabled={!confirmed || submitting}
              className="btn-primary"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting
                ? 'Đang lưu và tính Elo...'
                : mode === 'edit'
                  ? 'Lưu thay đổi & tính lại Elo'
                  : 'Xác nhận lưu trận đấu'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
