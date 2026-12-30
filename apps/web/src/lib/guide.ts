import { Chess } from "chess.js";
import { explainParts } from "./coach";
import { phaseOf, play, turnOf } from "./chess";
import { MAX_ELO, type Engine } from "./engine";
import { LESSONS } from "./lessons";
import { classify } from "./score";
import { explain } from "./tactics";
import type { EngineLine, Severity, Theme } from "./types";

/** Judges moves while I play: what is wrong, how to fix it, and a hint. */

const DEPTH = 14;
const RIVAL_DEPTH = 12;

export interface Judgement {
  uci: string;
  severity: Severity;
  loss: number;
  isBest: boolean;
  theme: Theme | null;
  before: EngineLine;
  after: EngineLine;
  /** What the move does wrong, without giving the right one away. */
  problem: string;
  /** What to look at before trying again. */
  advice: string;
  solution: string | null;
}

export class Guide {
  private known = new Map<string, Promise<EngineLine>>();

  constructor(private readonly engine: Pick<Engine, "search" | "pick">) {}

  /** Best line of a position. Asking early makes the next judgement faster. */
  evaluate(fen: string): Promise<EngineLine> {
    let line = this.known.get(fen);
    if (!line) {
      line = this.engine.search(fen, { depth: DEPTH }).then((l) => l[0]);
      this.known.set(fen, line);
      line.catch(() => this.known.delete(fen));
    }
    return line;
  }

  async judge(fen: string, uci: string): Promise<Judgement> {
    const color = turnOf(fen);
    const board = new Chess(fen);
    const next = new Chess(fen);
    if (!play(next, uci)) throw new Error("Jugada ilegal");
    const before = await this.evaluate(fen);
    const after = await this.evaluate(next.fen());
    const isBest = before.pv[0] === uci;
    const { severity, loss } = classify(before, after, color, { isBest, endsWell: next.isCheckmate() });
    const ply = (board.moveNumber() - 1) * 2 + (color === "b" ? 1 : 0);
    const theme = isBest ? null : explain({ fen, color, played: uci, before, after, best: before.pv, reply: after.pv, phase: phaseOf(board, ply) });
    const parts = explainParts({ uci, before, after, best: before.pv, reply: after.pv, theme: theme ?? undefined }, fen);
    const lesson = theme && LESSONS[theme.id];
    return {
      uci, severity, loss, isBest, theme, before, after,
      problem: next.isStalemate()
        ? "Ahogas al rey rival: no está en jaque y no tiene jugadas. Son tablas."
        : theme?.side === "missed" && lesson
          ? `Dejas pasar una oportunidad. Tema: ${lesson.name.toLowerCase()}.`
          : (parts.problem ?? "Había algo claramente mejor."),
      advice: next.isStalemate() ? "Antes de mover, comprueba que al rey rival le queda alguna casilla." : (lesson?.trick ?? "Mira jaques, capturas y amenazas antes de mover."),
      solution: parts.solution,
    };
  }

  /** The rival's move, at about the given rating. */
  reply(fen: string, elo: number): Promise<string> {
    return this.engine.pick(fen, { depth: RIVAL_DEPTH, elo: elo >= MAX_ELO ? undefined : elo });
  }
}

export type Ending = { result: "win" | "loss" | "draw"; reason: string };

/** How a game ended for `color`, or null if it goes on. `chess` must hold the
 *  whole game so repetitions count. */
export function endingOf(chess: Chess, color: "w" | "b"): Ending | null {
  if (chess.isCheckmate()) return chess.turn() === color ? { result: "loss", reason: "Te han dado mate" } : { result: "win", reason: "Jaque mate" };
  if (chess.isStalemate()) return { result: "draw", reason: "Tablas por ahogado" };
  if (chess.isInsufficientMaterial()) return { result: "draw", reason: "Tablas por falta de material" };
  if (chess.isThreefoldRepetition()) return { result: "draw", reason: "Tablas por repetición" };
  if (chess.isDrawByFiftyMoves()) return { result: "draw", reason: "Tablas por la regla de los 50 movimientos" };
  return null;
}
