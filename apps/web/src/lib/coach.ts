import { Chess } from "chess.js";
import { figurine, lineToSan, moveNumber, play } from "./chess";
import { LESSONS } from "./lessons";
import { family, spanish } from "./openings";
import { parseTimeControl } from "./pgn";
import { moveAccuracy, winChance } from "./score";
import type { Analysis, Attempt, Color, Game, MoveAnalysis, Phase, ThemeId } from "./types";

// The coach is a set of rules over stored analyses. It never estimates a move
// or a score: every sentence comes from an engine line or from counting.

export interface Reviewed {
  game: Game;
  moves: MoveAnalysis[];
}

/** Games until an error counts half: recent habits matter more. */
const HALF_LIFE = 20;
/** Below this many games the diagnosis is shown as provisional. */
export const MIN_GAMES = 10;
const RUSH_SECONDS = 3;

const isMine = (m: MoveAnalysis, color: Color) => (m.ply % 2 === 0) === (color === "w");

export function pairReviewed(games: Game[], analyses: Analysis[]): Reviewed[] {
  const byGame = new Map(analyses.map((a) => [a.gameId, a]));
  return games
    .flatMap((game) => {
      const a = byGame.get(game.id);
      return a && game.myColor ? [{ game, moves: a.moves }] : [];
    })
    .sort((a, b) => b.game.playedAt - a.game.playedAt);
}

export interface Weakness {
  theme: ThemeId;
  /** Ranking value: recent winning chances lost, eased by solved exercises. */
  score: number;
  errors: number;
  games: number;
  missed: number;
  allowed: number;
  /** Average winning-probability points lost each time. */
  avgLoss: number;
  /** Errors per 10 games in the newer half against the older half. */
  trend: "better" | "worse" | "same" | null;
  practice: { solved: number; total: number };
  examples: { gameId: string; ply: number; opponent: string; loss: number; playedAt: number }[];
}

export interface Bucket {
  key: string;
  games: number;
  /** Points per game as a percentage: win 100, draw 50. */
  points: number;
  accuracy: number;
}

export interface Report {
  games: number;
  provisional: boolean;
  accuracy: number;
  /** Accuracy per game, oldest first. */
  history: { gameId: string; playedAt: number; accuracy: number }[];
  weaknesses: Weakness[];
  phases: { phase: Phase; accuracy: number; moves: number }[];
  colors: Bucket[];
  openings: Bucket[];
  clock: {
    games: number;
    /** Share of my errors played in under 3 s with time left. */
    rushed: { errors: number; total: number };
    /** Error rate with the clock almost out, against the rest of moves. */
    pressure: { rate: number; normalRate: number; moves: number } | null;
  } | null;
  /** Games with 85% winning chances or more at some point, and how many were not won. */
  winning: { reached: number; missed: { gameId: string; ply: number; opponent: string }[] };
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const round1 = (x: number) => Math.round(x * 10) / 10;
export const opponentOf = (g: Game) => (g.myColor === "b" ? g.white : g.black);

function serious(m: MoveAnalysis) {
  return m.severity === "mistake" || m.severity === "blunder";
}

export function buildReport(reviewed: Reviewed[], attempts: Attempt[]): Report {
  const mine = reviewed.map(({ game, moves }) => ({
    game,
    moves: moves.filter((m) => isMine(m, game.myColor!)),
  }));
  const accuracyOf = (moves: MoveAnalysis[]) => avg(moves.map((m) => moveAccuracy(m.loss)));

  return {
    games: mine.length,
    provisional: mine.length < MIN_GAMES,
    accuracy: round1(avg(mine.map((r) => accuracyOf(r.moves)))),
    history: mine
      .map((r) => ({ gameId: r.game.id, playedAt: r.game.playedAt, accuracy: round1(accuracyOf(r.moves)) }))
      .reverse(),
    weaknesses: weaknesses(mine, attempts),
    phases: (["opening", "middlegame", "endgame"] as const).flatMap((phase) => {
      const moves = mine.flatMap((r) => r.moves.filter((m) => m.phase === phase));
      return moves.length ? [{ phase, accuracy: round1(accuracyOf(moves)), moves: moves.length }] : [];
    }),
    colors: buckets(mine, (g) => g.myColor!, 1),
    openings: buckets(mine, (g) => (g.opening ? `${g.myColor}|${family(g.opening)}` : null), 3),
    clock: clockStats(mine),
    winning: winningStats(reviewed),
  };
}

function weaknesses(mine: Reviewed[], attempts: Attempt[]): Weakness[] {
  const half = Math.ceil(mine.length / 2);
  const map = new Map<ThemeId, Weakness & { gameSet: Set<string>; newer: number; older: number; total: number }>();
  mine.forEach(({ game, moves }, index) => {
    const weight = 0.5 ** (index / HALF_LIFE);
    for (const m of moves) {
      if (!m.theme || !serious(m)) continue;
      const w = map.get(m.theme.id) ?? {
        theme: m.theme.id, score: 0, errors: 0, games: 0, missed: 0, allowed: 0, avgLoss: 0,
        trend: null, practice: { solved: 0, total: 0 }, examples: [], gameSet: new Set<string>(),
        newer: 0, older: 0, total: 0,
      };
      map.set(m.theme.id, w);
      w.score += m.loss * weight;
      w.total += m.loss;
      w.errors++;
      w[m.theme.side]++;
      w.gameSet.add(game.id);
      if (index < half) w.newer++;
      else w.older++;
      w.examples.push({ gameId: game.id, ply: m.ply, opponent: opponentOf(game), loss: m.loss, playedAt: game.playedAt });
    }
  });

  const newest = [...attempts].sort((a, b) => b.at - a.at);
  return [...map.values()]
    .map(({ gameSet, newer, older, total, ...w }) => {
      const recent = newest.filter((a) => a.theme === w.theme).slice(0, 10);
      const solved = recent.filter((a) => a.solved).length;
      // Good practice lowers the priority, but only games prove it is fixed.
      const ease = recent.length >= 5 ? 1 - 0.3 * (solved / recent.length) : 1;
      return {
        ...w,
        score: round1(w.score * ease),
        games: gameSet.size,
        avgLoss: round1(total / w.errors),
        practice: { solved, total: recent.length },
        trend: trendOf(newer, half, older, mine.length - half),
        // One example per game, the costliest first.
        examples: [...new Map(w.examples.sort((a, b) => a.loss - b.loss).map((e) => [e.gameId, e])).values()]
          .sort((a, b) => b.loss - a.loss)
          .slice(0, 5),
      };
    })
    .sort((a, b) => b.score - a.score);
}

/** Only calls a trend with enough games and a clear change. */
function trendOf(newer: number, newGames: number, older: number, oldGames: number): Weakness["trend"] {
  if (oldGames < MIN_GAMES || newer + older < 6) return null;
  const now = newer / newGames;
  const then = older / oldGames;
  if (now <= then * 0.7) return "better";
  if (now >= then * 1.4) return "worse";
  return "same";
}

function buckets(mine: Reviewed[], keyOf: (g: Game) => string | null, min: number): Bucket[] {
  const groups = new Map<string, Reviewed[]>();
  for (const r of mine) {
    const key = keyOf(r.game);
    if (key) groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return [...groups]
    .filter(([, rows]) => rows.length >= min)
    .map(([key, rows]) => {
      const scored = rows.filter((r) => r.game.outcome);
      return {
        key,
        games: rows.length,
        points: Math.round(avg(scored.map((r) => (r.game.outcome === "win" ? 100 : r.game.outcome === "draw" ? 50 : 0)))),
        accuracy: round1(avg(rows.map((r) => avg(r.moves.map((m) => moveAccuracy(m.loss)))))),
      };
    })
    .sort((a, b) => b.games - a.games);
}

function clockStats(mine: Reviewed[]): Report["clock"] {
  let games = 0;
  let rushed = 0;
  let errors = 0;
  const low = { moves: 0, errors: 0 };
  const normal = { moves: 0, errors: 0 };
  for (const { game, moves } of mine) {
    const tc = parseTimeControl(game.timeControl);
    // In bullet everything is fast: these habits say nothing there.
    if (!tc || tc.base < 180 || !moves.some((m) => m.clock != null)) continue;
    games++;
    const limit = Math.max(10, tc.base * 0.08);
    for (const m of moves) {
      if (m.clock == null || m.spent == null || m.phase === "opening") continue;
      const bucket = m.clock < limit ? low : normal;
      bucket.moves++;
      if (!serious(m)) continue;
      bucket.errors++;
      errors++;
      if (m.spent <= RUSH_SECONDS && m.clock > tc.base * 0.25) rushed++;
    }
  }
  if (!games) return null;
  return {
    games,
    rushed: { errors: rushed, total: errors },
    pressure:
      low.moves >= 20 && normal.moves >= 20
        ? { rate: round1((100 * low.errors) / low.moves), normalRate: round1((100 * normal.errors) / normal.moves), moves: low.moves }
        : null,
  };
}

function winningStats(reviewed: Reviewed[]): Report["winning"] {
  let reached = 0;
  const missed: Report["winning"]["missed"] = [];
  for (const { game, moves } of reviewed) {
    const color = game.myColor!;
    if (!moves.some((m) => winChance(m.after, color) >= 85)) continue;
    reached++;
    if (game.outcome === "win" || !game.outcome) continue;
    // The move that let the win go: my costliest one from a winning position.
    const slip = moves
      .filter((m) => isMine(m, color) && winChance(m.before, color) >= 70)
      .sort((a, b) => b.loss - a.loss)[0];
    missed.push({ gameId: game.id, ply: slip?.ply ?? 0, opponent: opponentOf(game) });
  }
  return { reached, missed };
}

// ── Sentences ────────────────────────────────────────────────────────────────

const PIECE: Record<string, string> = { p: "el peón", n: "el caballo", b: "el alfil", r: "la torre", q: "la dama", k: "el rey" };

function mateIn(mate: number | null): string {
  return mate ? `mate en ${Math.abs(mate)}` : "un mate forzado";
}

type Explainable = Pick<MoveAnalysis, "uci" | "best" | "reply" | "before" | "after" | "theme">;

/** Why a move was wrong, in words backed by the stored engine lines. */
export function explainMove(m: Explainable, fen: string): string[] {
  const { problem, solution } = explainParts(m, fen);
  return [problem, solution].filter((t): t is string => !!t);
}

/** `problem` never gives the right move away; `solution` does. */
export function explainParts(m: Explainable, fen: string): { problem: string | null; solution: string | null } {
  let problem: string | null = null;
  let solution: string | null = null;
  // Mates are shown to the end when the stored line reaches it.
  const length = (mating: boolean) => (mating ? 9 : 5);
  const best = lineToSan(fen, m.best, length(m.before.mate != null)).map(figurine);
  const chess = new Chess(fen);
  const played = play(chess, m.uci);
  const reply = played ? lineToSan(chess.fen(), m.reply, length(m.after.mate != null) - 1).map(figurine) : [];
  const t = m.theme;
  const piece = t?.piece ? PIECE[t.piece] : null;

  if (t?.side === "allowed" && reply.length) {
    const line = reply.join(" ");
    const text: Partial<Record<ThemeId, string>> = {
      hanging: `Deja ${piece ?? "una pieza"} de ${t.squares[0]} al alcance del rival: ${reply[0]}.`,
      mate: `Permite ${mateIn(m.after.mate)}: ${line}.`,
      back_rank: `Permite el mate del pasillo: ${line}.`,
      fork: `Permite un ataque doble desde ${t.squares[0]}: ${line}.`,
      pin: `Permite una clavada: ${line}.`,
      skewer: `Permite una enfilada: ${line}.`,
      discovered: `Permite un ataque a la descubierta: ${line}.`,
      calculation: `Pierde material en pocas jugadas: ${line}.`,
      king_safety: `Debilita a tu rey. La respuesta fuerte es ${reply[0]}.`,
    };
    problem = text[t.id] ?? `La respuesta fuerte del rival es ${reply[0]}.`;
  }
  if (best.length) {
    const line = best.join(" ");
    const missed: Partial<Record<ThemeId, string>> = {
      free_piece: `Había ${piece ? piece.replace(/^el /, "un ").replace(/^la /, "una ") : "material"} gratis en ${t?.squares[0]}: ${best[0]}.`,
      mate: `Tenías ${mateIn(m.before.mate)}: ${line}.`,
      back_rank: `Tenías el mate del pasillo: ${line}.`,
      fork: `Tenías un ataque doble desde ${t?.squares[0]}: ${line}.`,
      pin: `Tenías una clavada ganadora: ${line}.`,
      skewer: `Tenías una enfilada: ${line}.`,
      discovered: `Tenías un ataque a la descubierta: ${line}.`,
      calculation: `Tenías una línea que ganaba material: ${line}.`,
    };
    solution = (t?.side === "missed" && missed[t.id]) || `Lo mejor era ${line}.`;
  }
  return { problem, solution };
}

export interface Comment {
  ply: number;
  title: string;
  text: string;
}

/** The few moments of a game worth looking at. */
export function commentGame({ game, moves }: Reviewed): { summary: string; comments: Comment[] } {
  const color = game.myColor!;
  const mine = moves.filter((m) => isMine(m, color));
  const errors = mine.filter(serious).sort((a, b) => b.loss - a.loss);
  const result = game.outcome === "win" ? "Ganaste" : game.outcome === "loss" ? "Perdiste" : game.outcome === "draw" ? "Empataste" : "Partida sin resultado";
  const accuracy = Math.round(avg(mine.map((m) => moveAccuracy(m.loss))));
  let summary = `${result} con un ${accuracy} % de precisión`;
  if (!errors.length) summary += " y sin errores graves.";
  else summary += ` y ${errors.length === 1 ? "un error grave" : `${errors.length} errores graves`}.`;

  const comments: Comment[] = [];
  const chess = new Chess();
  const fens = moves.map((m) => {
    const fen = chess.fen();
    chess.move(m.san);
    return fen;
  });
  const label = (m: MoveAnalysis) => `${moveNumber(m.ply)} ${figurine(m.san)}`;
  const swing = (m: MoveAnalysis) =>
    `Tus opciones bajan del ${Math.round(winChance(m.before, color))} % al ${Math.round(winChance(m.after, color))} %.`;
  for (const m of errors.slice(0, 3).sort((a, b) => a.ply - b.ply)) {
    comments.push({
      ply: m.ply,
      title: `${label(m)} · ${m.theme ? LESSONS[m.theme.id].name : "Error"}`,
      text: [...explainMove(m, fens[m.ply]).slice(0, 1), swing(m)].join(" "),
    });
  }
  // An error by the rival that I did not use is as instructive as my own.
  const gift = moves
    .filter((m) => !isMine(m, color) && serious(m) && moves[m.ply + 1] && serious(moves[m.ply + 1]))
    .sort((a, b) => b.loss - a.loss)[0];
  if (gift && !comments.some((c) => c.ply === gift.ply + 1)) {
    comments.push({
      ply: gift.ply + 1,
      title: `${label(moves[gift.ply + 1])} · Oportunidad perdida`,
      text: `Tu rival acababa de fallar con ${figurine(gift.san)}. ${explainMove(moves[gift.ply + 1], fens[gift.ply + 1]).at(-1) ?? ""}`,
    });
  }
  return { summary, comments };
}

export interface Task {
  id: "sync" | "analyze" | "review" | "practice" | "weakness";
  title: string;
  detail: string;
  href?: string;
}

/** Today's plan: at most three things, the most useful first. */
export function planToday(input: { due: number; pending: number; lastLoss: Game | null; top: Weakness | null }): Task[] {
  const tasks: Task[] = [];
  if (input.due) {
    const n = Math.min(input.due, 10);
    tasks.push({ id: "practice", title: `Resuelve ${n} ${n === 1 ? "ejercicio" : "ejercicios"}`, detail: "Posiciones que tocan hoy", href: "/entrenar/?sesion=hoy" });
  }
  if (input.lastLoss) {
    tasks.push({
      id: "review",
      title: `Repasa tu derrota contra ${opponentOf(input.lastLoss)}`,
      detail: (input.lastLoss.opening && spanish(input.lastLoss.opening)) ?? "Mira dónde cambió la partida",
      href: `/partida/?id=${encodeURIComponent(input.lastLoss.id)}`,
    });
  }
  if (input.top) {
    tasks.push({ id: "weakness", title: `Trabaja: ${LESSONS[input.top.theme].name.toLowerCase()}`, detail: LESSONS[input.top.theme].trick, href: `/coach/#${input.top.theme}` });
  }
  if (input.pending) tasks.push({ id: "analyze", title: "Analiza tus últimas partidas", detail: `${input.pending} sin analizar` });
  return tasks.slice(0, 3);
}
