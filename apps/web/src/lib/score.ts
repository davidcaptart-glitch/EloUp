import type { Color, Score, Severity } from "./types";

// Moves are graded by the winning probability they give away, not by raw
// centipawns: going from +12 to +9 changes nothing, from +1 to −2 loses games.

/** Bump when the rules change so stored analyses can be told apart. */
export const CLASSIFIER_VERSION = 1;

export const BLUNDER_LOSS = 15;
export const MISTAKE_LOSS = 10;
export const INACCURACY_LOSS = 5;

/** 0–100 for `color`, using Lichess's published curve. */
export function winChance(score: Score, color: Color): number {
  let white: number;
  if (score.mate != null) white = score.mate > 0 ? 100 : 0;
  else white = 100 / (1 + Math.exp(-0.00368208 * (score.cp ?? 0)));
  return color === "w" ? white : 100 - white;
}

/** Mate distance from `color`'s side: positive when `color` mates. */
export function mateFor(score: Score, color: Color): number | null {
  if (score.mate == null) return null;
  return color === "w" ? score.mate : -score.mate;
}

export function classify(
  before: Score,
  after: Score,
  color: Color,
  opts: { isBest: boolean; endsWell?: boolean },
): { severity: Severity; loss: number } {
  // The engine's own choice, or a move that gives mate, is never an error.
  if (opts.isBest || opts.endsWell) return { severity: "good", loss: 0 };
  const loss = Math.max(0, winChance(before, color) - winChance(after, color));
  let severity: Severity = "good";
  if (loss >= BLUNDER_LOSS) severity = "blunder";
  else if (loss >= MISTAKE_LOSS) severity = "mistake";
  else if (loss >= INACCURACY_LOSS) severity = "inaccuracy";
  // Letting a forced mate slip is worth knowing even when still winning.
  if (severity === "good" && (mateFor(before, color) ?? 0) > 0 && after.mate == null) {
    severity = "inaccuracy";
  }
  return { severity, loss: Math.round(loss * 100) / 100 };
}

/** Lichess's per-move accuracy formula. */
export function moveAccuracy(loss: number): number {
  return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
}

/** Centipawns lost, with both sides clamped so mates don't swamp the average. */
export function cpLoss(before: Score, after: Score, color: Color): number {
  const cp = (s: Score) => {
    const v = s.mate != null ? (s.mate > 0 ? 1000 : -1000) : Math.max(-1000, Math.min(1000, s.cp ?? 0));
    return color === "w" ? v : -v;
  };
  return Math.max(0, cp(before) - cp(after));
}

/** "+1.4", "−0.3", "M3", "−M2" from White's side. */
export function scoreLabel(score: Score): string {
  if (score.mate != null) return `${score.mate < 0 ? "−" : ""}M${Math.abs(score.mate)}`;
  const cp = score.cp ?? 0;
  return `${cp > 0 ? "+" : cp < 0 ? "−" : ""}${(Math.abs(cp) / 100).toFixed(1)}`;
}
