const FACES = ['R', 'L', 'U', 'D', 'F', 'B'] as const;
const AXIS: Record<(typeof FACES)[number], number> = {
  R: 0,
  L: 0,
  U: 1,
  D: 1,
  F: 2,
  B: 2,
};
const MODIFIERS = ['', "'", '2'] as const;

/**
 * Generates a clean 20-move 3x3 scramble sequence (convenience helper for admins).
 * Avoids repeating the same face or redundant consecutive opposite-axis moves.
 */
export function generate3x3Scramble(length = 20): string {
  const moves: string[] = [];
  let prevFace: (typeof FACES)[number] | null = null;
  let prevAxis: number | null = null;

  for (let i = 0; i < length; i++) {
    let face: (typeof FACES)[number];
    do {
      face = FACES[Math.floor(Math.random() * FACES.length)];
    } while (
      face === prevFace ||
      (prevAxis !== null && i >= 2 && AXIS[face] === prevAxis && AXIS[moves[i - 2][0] as (typeof FACES)[number]] === prevAxis)
    );

    const mod = MODIFIERS[Math.floor(Math.random() * MODIFIERS.length)];
    moves.push(`${face}${mod}`);
    prevFace = face;
    prevAxis = AXIS[face];
  }

  return moves.join(' ');
}
