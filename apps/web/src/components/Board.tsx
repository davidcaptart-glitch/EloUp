"use client";

import { Chess, type Square } from "chess.js";
import { useMemo, useState } from "react";
import { Chessboard, defaultPieces } from "react-chessboard";
import { scoreLabel, winChance } from "@/lib/score";
import type { Color, Score } from "@/lib/types";
import { useSettings } from "./hooks";

export const BOARD_THEMES: Record<string, { label: string; light: string; dark: string }> = {
  eloup: { label: "EloUp", light: "#e3e9f5", dark: "#7690bf" },
  green: { label: "Verde", light: "#ebecd0", dark: "#6f9254" },
  wood: { label: "Madera", light: "#f0d9b5", dark: "#b58863" },
  grey: { label: "Gris", light: "#dcdee2", dark: "#8b919c" },
};

export interface BoardArrow {
  uci: string;
  kind: "best" | "played" | "engine";
}

const ARROW = { best: "#127a54", played: "#c42634", engine: "#2952d6" };

interface Props {
  fen: string;
  orientation?: Color;
  lastMove?: string | null;
  arrows?: BoardArrow[];
  /** Omit for a read-only board. Return false to reject the move. */
  onMove?: (uci: string) => boolean | void;
  /** Tint of the last move's squares. */
  tone?: "neutral" | "good" | "bad";
}

export default function Board({ fen, orientation = "w", lastMove, arrows = [], onMove, tone = "neutral" }: Props) {
  const theme = BOARD_THEMES[useSettings()?.boardTheme ?? "eloup"] ?? BOARD_THEMES.eloup;
  const [picked, setPicked] = useState<{ square: Square; fen: string } | null>(null);
  const [promotion, setPromotion] = useState<{ from: string; to: string; fen: string } | null>(null);
  const chess = useMemo(() => new Chess(fen), [fen]);
  const from = picked?.fen === fen ? picked.square : null;
  const targets = useMemo(() => (from ? chess.moves({ square: from, verbose: true }) : []), [chess, from]);

  const styles: Record<string, React.CSSProperties> = {};
  if (lastMove) {
    const color = { neutral: "rgba(255, 201, 60, .5)", good: "rgba(40, 180, 120, .55)", bad: "rgba(230, 60, 70, .55)" }[tone];
    for (const s of [lastMove.slice(0, 2), lastMove.slice(2, 4)]) styles[s] = { boxShadow: `inset 0 0 0 100px ${color}` };
  }
  if (chess.inCheck()) {
    const king = chess.findPiece({ type: "k", color: chess.turn() })[0];
    styles[king] = { background: "radial-gradient(circle, rgba(230,40,50,.95) 20%, rgba(230,40,50,0) 72%)" };
  }
  if (from) styles[from] = { boxShadow: "inset 0 0 0 100px rgba(41, 82, 214, .45)" };
  for (const m of targets) {
    styles[m.to] = {
      ...styles[m.to],
      backgroundImage: m.captured
        ? "radial-gradient(circle, transparent 58%, rgba(20,28,46,.38) 60%)"
        : "radial-gradient(circle, rgba(20,28,46,.38) 22%, transparent 24%)",
    };
  }

  function tryMove(a: string, b: string): boolean {
    if (!onMove) return false;
    const legal = chess.moves({ square: a as Square, verbose: true }).filter((m) => m.to === b);
    if (!legal.length) return false;
    setPicked(null);
    if (legal[0].promotion) {
      setPromotion({ from: a, to: b, fen });
      return false;
    }
    return onMove(a + b) !== false;
  }

  function onSquare(square: string) {
    if (!onMove) return;
    if (from && tryMove(from, square)) return;
    const piece = chess.get(square as Square);
    setPicked(piece?.color === chess.turn() && square !== from ? { square: square as Square, fen } : null);
  }

  return (
    <div className="relative aspect-square w-full touch-manipulation select-none overflow-hidden rounded-md">
      <Chessboard
        options={{
          id: "eloup",
          position: fen,
          boardOrientation: orientation === "w" ? "white" : "black",
          lightSquareStyle: { backgroundColor: theme.light },
          darkSquareStyle: { backgroundColor: theme.dark },
          lightSquareNotationStyle: { color: "#3c4a68", fontWeight: 600 },
          darkSquareNotationStyle: { color: "#ffffff", fontWeight: 600 },
          alphaNotationStyle: { fontSize: 10, position: "absolute", bottom: 1, right: 3 },
          numericNotationStyle: { fontSize: 10, position: "absolute", top: 1, left: 2 },
          squareStyles: styles,
          animationDurationInMs: 160,
          allowDragging: !!onMove,
          allowDrawingArrows: false,
          dragActivationDistance: 4,
          arrows: arrows.map((a) => ({ startSquare: a.uci.slice(0, 2), endSquare: a.uci.slice(2, 4), color: ARROW[a.kind] })),
          canDragPiece: ({ piece }) => piece.pieceType[0] === chess.turn(),
          onPieceDrop: ({ sourceSquare, targetSquare }) => !!targetSquare && tryMove(sourceSquare, targetSquare),
          onSquareClick: ({ square }) => onSquare(square),
        }}
      />
      {promotion?.fen === fen && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-ink/50" role="dialog" aria-label="Elige la pieza de coronación" onClick={() => setPromotion(null)}>
          <div className="flex gap-1 rounded-xl bg-surface p-2">
            {(["q", "r", "b", "n"] as const).map((p) => {
              const Piece = defaultPieces[`${chess.turn()}${p.toUpperCase()}`];
              return (
                <button
                  key={p}
                  className="h-14 w-14 rounded-lg hover:bg-raised"
                  aria-label={{ q: "Dama", r: "Torre", b: "Alfil", n: "Caballo" }[p]}
                  onClick={() => {
                    setPromotion(null);
                    onMove?.(promotion.from + promotion.to + p);
                  }}
                >
                  <Piece />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/** White's winning chances as a bar beside the board. */
export function EvalBar({ score, orientation }: { score: Score | null; orientation: Color }) {
  const white = score ? winChance(score, "w") : 50;
  return (
    <div
      className="relative w-2.5 shrink-0 overflow-hidden rounded-sm bg-[#2b3346] ring-1 ring-line"
      role="img"
      aria-label={score ? `Evaluación ${scoreLabel(score)}` : "Sin evaluación"}
    >
      <div
        className="absolute inset-0 bg-[#f4f6fb] transition-transform duration-200"
        style={{ transformOrigin: orientation === "w" ? "bottom" : "top", transform: `scaleY(${white / 100})` }}
      />
    </div>
  );
}
