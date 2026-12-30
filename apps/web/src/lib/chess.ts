import { Chess, validateFen, type Move, type PieceSymbol, type Square } from "chess.js";
import type { Color, Phase } from "./types";

export const PIECE_VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

export function other(color: Color): Color {
  return color === "w" ? "b" : "w";
}

export function turnOf(fen: string): Color {
  return fen.split(" ")[1] === "b" ? "b" : "w";
}

export function parseUci(uci: string) {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] };
}

/** Play a UCI move; null (and no change) if it is illegal. */
export function play(chess: Chess, uci: string): Move | null {
  try {
    return chess.move(parseUci(uci));
  } catch {
    return null;
  }
}

/** SAN of a UCI line. Stops at the first illegal move. */
export function lineToSan(fen: string, line: string[], max = 99): string[] {
  const chess = new Chess(fen);
  const out: string[] = [];
  for (const uci of line.slice(0, max)) {
    const move = play(chess, uci);
    if (!move) break;
    out.push(move.san);
  }
  return out;
}

export function fenAfter(fen: string, line: string[]): string {
  const chess = new Chess(fen);
  for (const uci of line) if (!play(chess, uci)) break;
  return chess.fen();
}

/** Throws with a readable reason if Stockfish could not search the position. */
export function assertPlayable(fen: string): Chess {
  const check = validateFen(fen);
  if (!check.ok) throw new Error(`FEN no válido: ${check.error}`);
  const chess = new Chess(fen);
  const waiting = other(chess.turn());
  const king = chess.findPiece({ type: "k", color: waiting })[0];
  if (king && chess.isAttacked(king, chess.turn())) {
    throw new Error("Posición imposible: el rey que no mueve está en jaque");
  }
  return chess;
}

/** Moves of a PGN's main line; throws if the text is not a legal game. */
export function movesOf(pgn: string): Move[] {
  const chess = new Chess();
  chess.loadPgn(pgn);
  return chess.history({ verbose: true });
}

export function phaseOf(chess: Chess, ply: number): Phase {
  let pieces = 0;
  for (const row of chess.board()) {
    for (const p of row) if (p && p.type !== "p" && p.type !== "k") pieces += PIECE_VALUE[p.type];
  }
  if (pieces <= 18) return "endgame";
  return ply < 20 ? "opening" : "middlegame";
}

/** Material of `color` minus the rival's, in pawns. */
export function balance(chess: Chess, color: Color): number {
  let total = 0;
  for (const row of chess.board()) {
    for (const p of row) {
      if (p && p.type !== "k") total += p.color === color ? PIECE_VALUE[p.type] : -PIECE_VALUE[p.type];
    }
  }
  return total;
}

/** Best material the side to move can net by capturing on `square`, counting
 *  every legal recapture (so pins are respected). */
export function captureGain(chess: Chess, square: Square): number {
  const captures = chess.moves({ verbose: true }).filter((m) => m.to === square && m.captured);
  if (!captures.length) return 0;
  captures.sort((a, b) => PIECE_VALUE[a.piece] - PIECE_VALUE[b.piece]);
  const move = captures[0];
  chess.move(move);
  const promoted = move.promotion ? PIECE_VALUE[move.promotion] - 1 : 0;
  const gain = PIECE_VALUE[move.captured!] + promoted - captureGain(chess, square);
  chess.undo();
  return Math.max(0, gain);
}

const FIGURINE: Record<string, string> = { K: "♔", Q: "♕", R: "♖", B: "♗", N: "♘" };

/** SAN with piece symbols, so it reads the same in any language. */
export function figurine(san: string): string {
  return san.replace(/[KQRBN]/g, (c) => FIGURINE[c]);
}

/** "12. " or "12… " before a move at this 0-based ply. */
export function moveNumber(ply: number): string {
  return `${Math.floor(ply / 2) + 1}${ply % 2 ? "…" : "."}`;
}
