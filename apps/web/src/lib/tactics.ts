import { Chess, type Move, type PieceSymbol, type Square } from "chess.js";
import { balance, captureGain, other, PIECE_VALUE, play } from "./chess";
import { mateFor } from "./score";
import type { Color, Phase, Score, Theme } from "./types";

// Finds out why a move was wrong. Every label needs proof in the engine's own
// lines: a fork only counts if that line then wins material. When nothing is
// proven, the error gets a general label instead of a guess.

/** Pawns that must be won for a tactic to count. */
export const MIN_GAIN = 2;

export const RAYS: Partial<Record<PieceSymbol, [number, number][]>> = {
  b: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
  r: [[1, 0], [-1, 0], [0, 1], [0, -1]],
};
RAYS.q = [...RAYS.b!, ...RAYS.r!];

export function step(square: string, dx: number, dy: number): Square | null {
  const file = square.charCodeAt(0) + dx;
  const rank = Number(square[1]) + dy;
  if (file < 97 || file > 104 || rank < 1 || rank > 8) return null;
  return `${String.fromCharCode(file)}${rank}` as Square;
}

export function piecesAlong(chess: Chess, from: Square, [dx, dy]: [number, number]) {
  const found: { square: Square; type: PieceSymbol; color: Color }[] = [];
  for (let s = step(from, dx, dy); s; s = step(s, dx, dy)) {
    const p = chess.get(s);
    if (p) found.push({ square: s, type: p.type, color: p.color });
  }
  return found;
}

/** Material `color` nets along a line, measured only at quiet points so a
 *  half-finished exchange is never counted as a win. */
export function lineGain(fen: string, line: string[], color: Color, max = 8): number {
  const chess = new Chess(fen);
  const start = balance(chess, color);
  const moves: Move[] = [];
  const totals: number[] = [];
  for (const uci of line.slice(0, max + 1)) {
    const move = play(chess, uci);
    if (!move) break;
    moves.push(move);
    totals.push(balance(chess, color) - start);
  }
  for (let i = moves.length - 2; i >= 0; i--) {
    const next = moves[i + 1];
    if (!next.captured && !next.promotion) return totals[i];
  }
  return chess.isGameOver() ? (totals.at(-1) ?? 0) : 0;
}

/** Rival pieces worth attacking from `by`: more valuable, undefended, or the king. */
export function targetsOf(chess: Chess, by: Square, attacker: Color): Square[] {
  const mine = chess.get(by);
  if (!mine) return [];
  const rival = other(attacker);
  const out: Square[] = [];
  for (const row of chess.board()) {
    for (const p of row) {
      if (!p || p.color !== rival || p.type === "p") continue;
      if (!chess.attackers(p.square, attacker).includes(by)) continue;
      const worth =
        p.type === "k" ||
        PIECE_VALUE[p.type] > PIECE_VALUE[mine.type] ||
        chess.attackers(p.square, rival).length === 0;
      if (worth) out.push(p.square);
    }
  }
  return out;
}

type Found = Pick<Theme, "id" | "squares" | "piece">;

/** The tactic a line starts with, or null. `line[0]` is played by the side to move. */
export function findTactic(fen: string, line: string[]): Found | null {
  const chess = new Chess(fen);
  const color = chess.turn();
  const before = new Chess(fen);
  const move = line[0] ? play(chess, line[0]) : null;
  if (!move) return null;

  // Mate at the end of the line, on the rival's back rank by a rook or queen.
  const end = new Chess(fen);
  let last: Move | null = null;
  for (const uci of line) {
    const m = play(end, uci);
    if (!m) break;
    last = m;
  }
  if (end.isCheckmate() && last && last.color === color) {
    const king = end.findPiece({ type: "k", color: other(color) })[0];
    const home = color === "w" ? "8" : "1";
    const boxed = [-1, 0, 1].some((dx) => {
      const front = step(king, dx, color === "w" ? -1 : 1);
      const p = front && end.get(front);
      return p && p.type === "p" && p.color !== color;
    });
    const backRank = boxed && king[1] === home && last.to[1] === home && (last.piece === "r" || last.piece === "q");
    return { id: backRank ? "back_rank" : "mate", squares: [last.to, king] };
  }

  if (lineGain(fen, line, color) < MIN_GAIN) return null;

  // Free material: the first capture already wins it.
  if (move.captured && move.captured !== "p") {
    const gain = captureGain(before, move.to);
    if (gain >= MIN_GAIN) return { id: "free_piece", squares: [move.to], piece: move.captured };
  }

  const taken = new Set<string>();
  {
    const probe = new Chess(fen);
    for (const uci of line.slice(0, 7)) {
      const m = play(probe, uci);
      if (!m) break;
      if (m.color === color && m.captured && m !== move) taken.add(m.to);
    }
  }
  const recaptured = line[1]?.slice(2, 4) === move.to;

  if (!recaptured) {
    const targets = targetsOf(chess, move.to, color);
    if (targets.length >= 2 && targets.some((t) => taken.has(t) || chess.get(t)?.type === "k")) {
      return { id: "fork", squares: [move.to, ...targets], piece: chess.get(move.to)!.type };
    }
    const moved = chess.get(move.to)!;
    for (const dir of RAYS[moved.type] ?? []) {
      const [front, back] = piecesAlong(chess, move.to, dir);
      if (!front || !back || front.color === color || back.color === color) continue;
      if (front.type === "p" || back.type === "p") continue;
      if (!taken.has(front.square) && !taken.has(back.square)) continue;
      const id = PIECE_VALUE[back.type] > PIECE_VALUE[front.type] ? "pin" : "skewer";
      return { id, squares: [move.to, front.square, back.square], piece: moved.type };
    }
  }

  // Discovered: another line piece now attacks through the vacated square.
  for (const target of taken) {
    const now = chess.attackers(target as Square, color).filter((s) => s !== move.to);
    const then = before.attackers(target as Square, color);
    const opened = now.find((s) => !then.includes(s) && RAYS[chess.get(s)!.type]);
    if (opened && chess.get(target as Square)) {
      return { id: "discovered", squares: [opened, target], piece: chess.get(opened)!.type };
    }
  }
  return { id: "calculation", squares: [move.to] };
}

export interface Mistake {
  fen: string;
  color: Color;
  played: string;
  before: Score;
  after: Score;
  best: string[];
  reply: string[];
  phase: Phase;
}

/** One theme per error, the most concrete that can be proven. */
export function explain(m: Mistake): Theme {
  const chess = new Chess(m.fen);
  const move = play(chess, m.played);
  const afterFen = chess.fen();

  // What the rival can now do.
  let allowed = m.reply.length ? findTactic(afterFen, m.reply) : null;
  if ((mateFor(m.after, m.color) ?? 1) < 0 && (mateFor(m.before, m.color) ?? 1) > 0) {
    const mating = allowed?.id === "back_rank" ? "back_rank" : "mate";
    return { id: mating, side: "allowed", squares: allowed && (allowed.id === "mate" || allowed.id === "back_rank") ? allowed.squares : [] };
  }
  // What I could have done instead.
  let missed = findTactic(m.fen, m.best);
  if ((mateFor(m.before, m.color) ?? 0) > 0 && m.after.mate == null) {
    return { id: missed?.id === "back_rank" ? "back_rank" : "mate", side: "missed", squares: missed && (missed.id === "mate" || missed.id === "back_rank") ? missed.squares : [] };
  }

  // Compare both lines from the same starting point. An even trade is not a
  // hanging piece, and taking the same piece another way is not missing it.
  const got = lineGain(m.fen, [m.played, ...m.reply], m.color);
  const could = lineGain(m.fen, m.best, m.color);
  if (could - got < MIN_GAIN) missed = allowed = null;
  else {
    if (got > -MIN_GAIN) allowed = null;
    if (could < MIN_GAIN || (move?.captured && m.best[0]?.slice(2, 4) === move.to)) missed = null;
  }

  if (allowed?.id === "free_piece") return { ...allowed, id: "hanging", side: "allowed" };
  if (missed && missed.id !== "calculation") return { ...missed, side: "missed" };
  if (allowed) return { ...allowed, side: "allowed" };
  if (missed) return { ...missed, side: "missed" };

  const squares = move ? [move.to] : [];
  if (move && weakensKing(new Chess(m.fen), move)) return { id: "king_safety", side: "allowed", squares };
  if (m.phase === "opening") return { id: "opening", side: "allowed", squares };
  if (m.phase === "endgame") return { id: "endgame", side: "allowed", squares };
  return { id: "positional", side: "allowed", squares };
}

/** Gave up castling with a king move, or pushed a pawn in front of a castled king. */
function weakensKing(before: Chess, move: Move): boolean {
  if (before.board().flat().every((p) => p?.type !== "q")) return false;
  const rights = before.getCastlingRights(move.color);
  if (move.piece === "k") return !move.isKingsideCastle() && !move.isQueensideCastle() && (rights.k || rights.q);
  if (move.piece !== "p") return false;
  const king = before.findPiece({ type: "k", color: move.color })[0];
  const home = move.color === "w" ? "1" : "8";
  if (king[1] !== home || "de".includes(king[0])) return false;
  return Math.abs(king.charCodeAt(0) - move.from.charCodeAt(0)) <= 1 && move.from[1] === (move.color === "w" ? "2" : "7");
}
