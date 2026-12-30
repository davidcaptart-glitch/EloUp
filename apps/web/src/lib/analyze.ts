import { Chess } from "chess.js";
import { movesOf, phaseOf } from "./chess";
import { db } from "./db";
import { ENGINE_ID, type Engine, type SearchOptions } from "./engine";
import { exercisesFrom } from "./exercises";
import { clocksOf, parseTimeControl } from "./pgn";
import { CLASSIFIER_VERSION, classify, cpLoss, moveAccuracy, winChance, INACCURACY_LOSS } from "./score";
import { explain } from "./tactics";
import type { Analysis, Color, EngineLine, Game, GameSummary, MoveAnalysis } from "./types";

/** Errors are searched again this much deeper before being reported. */
const VERIFY_EXTRA_DEPTH = 3;
/** Openings repeat between games, so their evaluations are kept for good. */
const KEEP_PLIES = 14;

type Searcher = Pick<Engine, "search">;

function cacheKey(fen: string, depth: number): string {
  // Move counters don't change the evaluation enough to matter.
  return `${ENGINE_ID}|${depth}|${fen.split(" ").slice(0, 4).join(" ")}`;
}

async function cachedSearch(engine: Searcher, fen: string, opts: SearchOptions): Promise<EngineLine> {
  const key = cacheKey(fen, opts.depth);
  const hit = await db.evals.get(key);
  if (hit) return hit.lines[0];
  const lines = await engine.search(fen, opts);
  await db.evals.put({ key, lines });
  return lines[0];
}

export interface Progress {
  ply: number;
  total: number;
}

/** Evaluate a whole game. Finished positions are cached as they come, so an
 *  interrupted game resumes where it stopped. */
export async function analyzeMoves(
  game: Pick<Game, "pgn" | "myColor" | "timeControl">,
  engine: Searcher,
  opts: { depth: number; signal?: AbortSignal; onProgress?: (p: Progress) => void },
): Promise<MoveAnalysis[]> {
  const moves = movesOf(game.pgn);
  const fens = [...moves.map((m) => m.before), moves.at(-1)!.after];
  const evals: EngineLine[] = [];
  for (const [i, fen] of fens.entries()) {
    opts.onProgress?.({ ply: i, total: fens.length });
    evals.push(await cachedSearch(engine, fen, { depth: opts.depth, signal: opts.signal }));
  }

  const clocks = clocksOf(game.pgn, moves.length);
  const tc = parseTimeControl(game.timeControl);
  const out: MoveAnalysis[] = [];
  for (const [ply, move] of moves.entries()) {
    const uci = move.from + move.to + (move.promotion ?? "");
    const color = move.color;
    const board = new Chess(move.before);
    let before = evals[ply];
    let after = evals[ply + 1];
    let accepted: string[] | undefined;
    const grade = () =>
      classify(before, after, color, { isBest: before.pv[0] === uci, endsWell: move.san.endsWith("#") });
    let result = grade();

    // Confirm my own errors with a deeper search and find the alternatives.
    if (color === game.myColor && (result.severity === "mistake" || result.severity === "blunder")) {
      const deep = { depth: opts.depth + VERIFY_EXTRA_DEPTH, signal: opts.signal };
      const lines = await engine.search(move.before, { ...deep, multipv: 3 });
      before = lines[0];
      after = (await engine.search(move.after, deep))[0];
      result = grade();
      const top = winChance(before, color);
      accepted = lines.filter((l) => top - winChance(l, color) < INACCURACY_LOSS).map((l) => l.pv[0]);
    }

    const row: MoveAnalysis = {
      ply, san: move.san, uci,
      before: { cp: before.cp, mate: before.mate },
      after: { cp: after.cp, mate: after.mate },
      best: before.pv.slice(0, 10),
      reply: after.pv.slice(0, 10),
      ...result,
      phase: phaseOf(board, ply),
    };
    if (clocks.length) {
      row.clock = clocks[ply];
      const previous = ply >= 2 ? clocks[ply - 2] : tc?.base;
      if (previous != null) row.spent = Math.max(0, previous - clocks[ply] + (tc?.increment ?? 0));
    }
    if (color === game.myColor && result.severity !== "good") {
      if (accepted) row.accepted = accepted;
      row.theme = explain({
        fen: move.before, color, played: uci, before: row.before, after: row.after,
        best: before.pv, reply: after.pv, phase: row.phase,
      });
    }
    out.push(row);
  }
  return out;
}

export function summarize(moves: MoveAnalysis[], color: Color): GameSummary {
  const mine = moves.filter((m) => (m.ply % 2 === 0) === (color === "w"));
  const n = Math.max(1, mine.length);
  const themes: GameSummary["themes"] = {};
  for (const m of mine) {
    if (m.theme && (m.severity === "mistake" || m.severity === "blunder")) themes[m.theme.id] = (themes[m.theme.id] ?? 0) + 1;
  }
  const count = (s: string) => mine.filter((m) => m.severity === s).length;
  return {
    accuracy: Math.round((mine.reduce((t, m) => t + moveAccuracy(m.loss), 0) / n) * 10) / 10,
    acpl: Math.round(mine.reduce((t, m) => t + (m.severity === "good" && m.loss === 0 ? 0 : cpLoss(m.before, m.after, color)), 0) / n),
    blunders: count("blunder"),
    mistakes: count("mistake"),
    inaccuracies: count("inaccuracy"),
    themes,
  };
}

/** Complete the summaries made before they counted each kind of error. */
export async function fillThemes(player: string): Promise<void> {
  const old = await db.games.where({ player, status: "done" }).filter((g) => !!g.summary && !g.summary.themes && !!g.myColor).toArray();
  for (let i = 0; i < old.length; i += 20) {
    const part = old.slice(i, i + 20);
    const analyses = new Map((await db.analyses.where("[gameId+current]").anyOf(part.map((g) => [g.id, 1])).toArray()).map((a) => [a.gameId, a]));
    await db.transaction("rw", db.games, async () => {
      for (const g of part) {
        const moves = analyses.get(g.id)?.moves;
        const now = await db.games.get(g.id);
        if (!now?.summary || now.summary.themes) continue;
        await db.games.update(g.id, { summary: { ...now.summary, themes: moves ? summarize(moves, g.myColor!).themes : {} } });
      }
    });
  }
}

/** Store a finished analysis. The previous one stays as history. */
export async function saveAnalysis(game: Game, moves: MoveAnalysis[], depth: number): Promise<void> {
  const analysis: Analysis = {
    gameId: game.id, current: 1, engine: ENGINE_ID, depth,
    classifier: CLASSIFIER_VERSION, createdAt: Date.now(), moves,
  };
  await db.transaction("rw", [db.games, db.analyses, db.exercises, db.attempts, db.evals], async () => {
    await db.analyses.where({ gameId: game.id, current: 1 }).modify({ current: 0 });
    await db.analyses.add(analysis);
    await db.games.update(game.id, {
      status: "done", error: undefined,
      summary: game.myColor ? summarize(moves, game.myColor) : undefined,
    });

    // Refresh this game's exercises, keeping the ones already practised.
    const fresh = exercisesFrom(game, moves);
    const stored = await db.exercises.where({ gameId: game.id }).toArray();
    for (const old of stored) {
      const practised = await db.attempts.where({ exerciseId: old.id }).count();
      if (!practised) await db.exercises.delete(old.id);
    }
    const kept = new Set((await db.exercises.where({ gameId: game.id }).toArray()).map((e) => e.id));
    await db.exercises.bulkAdd(fresh.filter((e) => !kept.has(e.id)));

    // Beyond the opening, cached positions were only needed to resume.
    const sources = moves.filter((m) => m.ply >= KEEP_PLIES);
    if (sources.length) {
      const chess = new Chess();
      const keys: string[] = [];
      for (const m of moves) {
        chess.move(m.san);
        if (m.ply + 1 >= KEEP_PLIES) keys.push(cacheKey(chess.fen(), depth));
      }
      await db.evals.bulkDelete(keys);
    }
  });
}

