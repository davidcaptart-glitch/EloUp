import { Chess } from "chess.js";
import { play } from "./chess";
import { db } from "./db";
import type { Exercise, Game, MoveAnalysis, ThemeId } from "./types";

const DAY = 86_400_000;
/** Days until the next review after each consecutive success. */
const INTERVALS = [1, 3, 7, 16, 35, 90];

const GENERAL = new Set<ThemeId>(["opening", "endgame", "positional", "king_safety"]);

/** Positions from my own errors worth solving again. */
export function exercisesFrom(game: Game, moves: MoveAnalysis[]): Exercise[] {
  if (!game.myColor) return [];
  const chess = new Chess();
  const out: Exercise[] = [];
  for (const m of moves) {
    const fen = chess.fen();
    chess.move(m.san);
    if (!m.theme || !m.accepted?.length || (m.severity !== "mistake" && m.severity !== "blunder")) continue;
    // With no concrete idea and many good moves there is nothing to find.
    if (GENERAL.has(m.theme.id) && m.accepted.length >= 3) continue;
    out.push({
      id: `own:${game.id}:${m.ply}`,
      player: game.player,
      source: "own",
      fen,
      solution: m.best.slice(0, 1),
      accepted: m.accepted,
      theme: m.theme.id,
      rating: null,
      gameId: game.id,
      ply: m.ply,
      played: m.uci,
      level: 0,
      due: 0,
      // The date of the game: old games are analysed last, but recent errors come first.
      createdAt: game.playedAt,
    });
  }
  return out;
}

export type Verdict = "correct" | "wrong" | "unknown";

/** Check the solver's move number `step` (0-based count of solver moves).
 *  `unknown` means only the engine can tell (own exercises). */
export function check(ex: Exercise, step: number, fen: string, uci: string): Verdict {
  if (ex.solution[step * 2] === uci) return "correct";
  const chess = new Chess(fen);
  // Any mate solves a position, even if the solution shows another one.
  if (play(chess, uci) && chess.isCheckmate()) return "correct";
  if (step === 0 && ex.accepted.includes(uci)) return "correct";
  if (ex.played === uci) return "wrong";
  return ex.source === "own" ? "unknown" : "wrong";
}

export function schedule(ex: Pick<Exercise, "level">, solved: boolean, now: number): { level: number; due: number } {
  if (!solved) return { level: 0, due: now + DAY };
  const level = Math.min(ex.level + 1, INTERVALS.length);
  return { level, due: now + INTERVALS[level - 1] * DAY };
}

/** Record the first answer to an exercise; right or wrong, it always counts. */
export async function recordAttempt(ex: Exercise, solved: boolean, now = Date.now()): Promise<void> {
  await db.transaction("rw", db.exercises, db.attempts, async () => {
    await db.attempts.add({ exerciseId: ex.id, player: ex.player, theme: ex.theme, solved: solved ? 1 : 0, at: now });
    await db.exercises.update(ex.id, schedule(ex, solved, now));
  });
}

/** Due exercises: failed ones first, then never seen, newest first. */
export async function dueExercises(player: string, theme?: ThemeId, now = Date.now()): Promise<Exercise[]> {
  const rows = await db.exercises.where("[player+due]").between([player, 0], [player, now], true, true).toArray();
  return rows
    .filter((e) => !theme || e.theme === theme)
    .sort((a, b) => Number(b.due > 0) - Number(a.due > 0) || b.createdAt - a.createdAt);
}

/** Lichess puzzle themes that train each weakness. */
export const LICHESS_THEME: Partial<Record<ThemeId, string>> = {
  mate: "mate",
  back_rank: "backRankMate",
  hanging: "hangingPiece",
  free_piece: "hangingPiece",
  fork: "fork",
  pin: "pin",
  skewer: "skewer",
  discovered: "discoveredAttack",
  calculation: "middlegame",
  king_safety: "exposedKing",
  opening: "opening",
  endgame: "endgame",
  positional: "quietMove",
};

interface LichessPuzzle {
  game: { pgn: string };
  puzzle: { id: string; initialPly: number; solution: string[]; rating: number };
}

/** The API gives the game's moves and the ply just before the rival's last move,
 *  so the position to solve is one move further. Null if the data is not legal. */
export function fromLichess(raw: LichessPuzzle, theme: ThemeId, player: string): Exercise | null {
  try {
    const chess = new Chess();
    for (const san of raw.game.pgn.split(" ").slice(0, raw.puzzle.initialPly + 1)) chess.move(san);
    const fen = chess.fen();
    for (const uci of raw.puzzle.solution) if (!play(chess, uci)) return null;
    return {
      id: `lichess:${player}:${raw.puzzle.id}`, player, source: "lichess", fen,
      solution: raw.puzzle.solution, accepted: [], theme, rating: raw.puzzle.rating,
      gameId: null, ply: null, played: null, level: 0, due: 0, createdAt: Date.now(),
    };
  } catch {
    return null;
  }
}

/** Download puzzles for a theme so they can be solved offline. */
export async function fetchPuzzles(theme: ThemeId, player: string, count = 15): Promise<number> {
  const name = LICHESS_THEME[theme] ?? "mix";
  const r = await fetch(`https://lichess.org/api/puzzle/batch/${name}?nb=${count}`);
  if (!r.ok) throw new Error(r.status === 429 ? "Lichess pide esperar un minuto" : `Lichess respondió ${r.status}`);
  const data = (await r.json()) as { puzzles?: LichessPuzzle[] };
  const found = (data.puzzles ?? []).flatMap((p) => fromLichess(p, theme, player) ?? []);
  return db.transaction("rw", db.exercises, async () => {
    const known = await db.exercises.bulkGet(found.map((e) => e.id));
    const fresh = found.filter((_, i) => !known[i]);
    await db.exercises.bulkAdd(fresh);
    return fresh.length;
  });
}
