import { Chess } from "chess.js";
import { captureGain, PIECE_VALUE, play } from "./chess";
import type { OpeningBook } from "./openings";
import { winChance } from "./score";
import type { Color, MoveAnalysis } from "./types";

// A name for every move, good or bad. It is worked out from the stored analysis
// each time, so old games get it too. The rules are EloUp's own: other sites use
// similar names with their own unpublished criteria.

export type Quality =
  | "brilliant" | "great" | "best" | "excellent" | "good" | "book" | "forced"
  | "inaccuracy" | "miss" | "mistake" | "blunder";

export const QUALITY: Record<Quality, { label: string; plural: string; mark: string; color: string; meaning: string }> = {
  brilliant: { label: "Brillante", plural: "Brillantes", mark: "!!", color: "#12908b", meaning: "Entregas material y aun así es de lo mejor que había." },
  great: { label: "Gran jugada", plural: "Grandes jugadas", mark: "!", color: "#3d73b4", meaning: "Encuentras la mejor respuesta justo después de un error del rival." },
  best: { label: "La mejor", plural: "Mejores", mark: "★", color: "#2f8a45", meaning: "Coincide con la primera opción del motor." },
  excellent: { label: "Excelente", plural: "Excelentes", mark: "✓✓", color: "#4b8f3a", meaning: "Prácticamente igual de buena que la mejor." },
  good: { label: "Buena", plural: "Buenas", mark: "✓", color: "#6a8a4c", meaning: "Mantiene la posición, aunque había algo un poco mejor." },
  book: { label: "Teoría", plural: "De teoría", mark: "T", color: "#94714d", meaning: "Sigue una apertura conocida." },
  forced: { label: "Única", plural: "Únicas", mark: "→", color: "#6b7280", meaning: "No había otra jugada legal." },
  inaccuracy: { label: "Imprecisión", plural: "Imprecisiones", mark: "?!", color: "#b5830a", meaning: "Cede entre 5 y 10 puntos de opciones de ganar, o deja escapar un mate." },
  miss: { label: "Ocasión perdida", plural: "Ocasiones perdidas", mark: "✗", color: "#c2527a", meaning: "El rival falló y no lo aprovechas." },
  mistake: { label: "Error", plural: "Errores", mark: "?", color: "#c96a1b", meaning: "Cede entre 10 y 15 puntos de opciones de ganar." },
  blunder: { label: "Error grave", plural: "Errores graves", mark: "??", color: "#c62f3b", meaning: "Cede 15 puntos o más de opciones de ganar." },
};

export const QUALITIES = Object.keys(QUALITY) as Quality[];

const EXCELLENT_LOSS = 2;
const serious = (m?: MoveAnalysis) => m?.severity === "mistake" || m?.severity === "blunder";
const colorOf = (ply: number): Color => (ply % 2 === 0 ? "w" : "b");

/** Material offered by a move: what the rival can win at once by capturing,
 *  minus what the move itself captured. */
export function sacrifice(before: string, uci: string): number {
  const chess = new Chess(before);
  const move = play(chess, uci);
  if (!move || chess.isGameOver()) return 0;
  const won = (move.captured ? PIECE_VALUE[move.captured] : 0) + (move.promotion ? PIECE_VALUE[move.promotion] - 1 : 0);
  const squares = new Set(chess.moves({ verbose: true }).filter((m) => m.captured && m.captured !== "p").map((m) => m.to));
  return Math.max(0, ...[...squares].map((s) => captureGain(chess, s))) - won;
}

/** One quality per move. Without the book, opening moves get their plain grade. */
export function gradeMoves(moves: MoveAnalysis[], book?: OpeningBook | null): Quality[] {
  let theory = -1;
  if (book) {
    let key = "";
    for (const [i, m] of moves.entries()) {
      if (i >= 40) break;
      key = key ? `${key} ${m.san}` : m.san;
      if (Object.hasOwn(book, key)) theory = i;
    }
  }
  const chess = new Chess();
  return moves.map((m, i) => {
    const fen = chess.fen();
    const options = chess.moves().length;
    chess.move(m.san);
    const color = colorOf(m.ply);
    const before = winChance(m.before, color);
    const after = winChance(m.after, color);
    const gift = serious(moves[i - 1]);

    if (m.severity === "inaccuracy") return i <= theory ? "book" : "inaccuracy";
    if (serious(m)) return gift && before >= 60 && after >= 40 ? "miss" : (m.severity as "mistake" | "blunder");
    if (i <= theory) return "book";
    if (options === 1) return "forced";
    const best = m.best[0] === m.uci || m.san.endsWith("#");
    // Not when everything already wins, nor when the piece was lost anyway.
    if ((best || m.loss < EXCELLENT_LOSS) && after >= 50 && before < 95 && sacrifice(fen, m.uci) >= 2 && !wasLosing(fen, color)) return "brilliant";
    const recapture = i > 0 && m.uci.slice(2, 4) === moves[i - 1].uci.slice(2, 4);
    if (best && gift && !recapture && before >= 50) return "great";
    if (best) return "best";
    return m.loss < EXCELLENT_LOSS ? "excellent" : "good";
  });
}

/** Would `color` lose a piece here even by passing? Then giving it is no sacrifice. */
function wasLosing(fen: string, color: Color): boolean {
  const parts = fen.split(" ");
  parts[1] = color === "w" ? "b" : "w";
  parts[3] = "-";
  try {
    const chess = new Chess(parts.join(" "));
    const mine = new Chess(fen);
    if (mine.inCheck()) return true;
    const targets = new Set(chess.moves({ verbose: true }).filter((m) => m.captured && m.captured !== "p").map((m) => m.to));
    return [...targets].some((s) => captureGain(chess, s) >= 2);
  } catch {
    return true;
  }
}

export function countQualities(grades: Quality[], color: Color): Partial<Record<Quality, number>> {
  const out: Partial<Record<Quality, number>> = {};
  grades.forEach((q, ply) => {
    if (colorOf(ply) === color) out[q] = (out[q] ?? 0) + 1;
  });
  return out;
}
