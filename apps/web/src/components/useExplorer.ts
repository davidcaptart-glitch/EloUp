"use client";

import { Chess } from "chess.js";
import { useCallback, useEffect, useMemo, useState } from "react";
import { play } from "@/lib/chess";

export interface MainMove {
  san: string;
  uci: string;
  before: string;
  after: string;
}

/** Walk a game and try other moves without losing the place in it.
 *  `ply` is the last move played; -1 is the starting position. */
export function useExplorer(startFen: string, main: MainMove[], initialPly = -1) {
  const [ply, setPly] = useState(initialPly);
  const [branch, setBranch] = useState<string[]>([]);
  /** Moves of the branch currently on the board. */
  const [shown, setShown] = useState(0);

  const at = Math.max(-1, Math.min(ply, main.length - 1));
  const base = at < 0 ? startFen : main[at].after;
  const { fen, sans } = useMemo(() => {
    const chess = new Chess(base);
    const sans: string[] = [];
    let fen = base;
    branch.forEach((uci, i) => {
      const m = play(chess, uci);
      if (m) sans.push(m.san);
      if (i < shown) fen = chess.fen();
    });
    return { fen, sans };
  }, [base, branch, shown]);

  const seek = useCallback((to: number) => {
    setBranch([]);
    setShown(0);
    setPly(Math.max(-1, Math.min(to, main.length - 1)));
  }, [main.length]);

  /** Put a saved variation on the board, just after its first move. */
  const load = useCallback((from: number, moves: string[]) => {
    setPly(from);
    setBranch(moves);
    setShown(Math.min(1, moves.length));
  }, []);

  const step = useCallback((delta: 1 | -1) => {
    if (branch.length && !(delta < 0 && shown === 0) && !(delta > 0 && shown === branch.length)) setShown(shown + delta);
    else if (!branch.length) seek(at + delta);
  }, [branch.length, shown, seek, at]);

  /** Play a move from the current position: along the game if it matches it. */
  const move = useCallback((uci: string) => {
    if (!branch.length && main[at + 1]?.uci === uci) return seek(at + 1);
    if (!play(new Chess(fen), uci)) return;
    setBranch([...branch.slice(0, shown), uci]);
    setShown(shown + 1);
  }, [branch, shown, main, at, fen, seek]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if ((e.target as HTMLElement).closest("input, textarea, select")) return;
      if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "Home") seek(-1);
      else if (e.key === "End") seek(main.length - 1);
      else return;
      e.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [step, seek, main.length]);

  const last = shown ? branch[shown - 1] : at >= 0 ? main[at].uci : null;
  return { fen, base, ply: at, seek, step, move, load, last, branch: { active: branch.length > 0, moves: branch, sans, shown, show: setShown, leave: () => seek(at) } };
}

export type Explorer = ReturnType<typeof useExplorer>;
