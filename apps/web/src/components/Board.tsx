"use client";

import { Chess, type Square } from "chess.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { Chessboard } from "react-chessboard";
import { BASE } from "@/lib/base";
import { scoreLabel, winChance } from "@/lib/score";
import { playSound, soundOf } from "@/lib/sound";
import type { Color, Score } from "@/lib/types";
import type { Quality } from "@/lib/quality";
import { useSettings } from "./hooks";
import { QualityMark } from "./Quality";

/** Textures live in public/boards (scripts/boards.py). `dark` and `light` also
 *  colour the coordinates, each on the opposite square. */
export const BOARD_THEMES: Record<string, { label: string; dark: string; light: string }> = {
  wood: { label: "Nogal", dark: "#74421f", light: "#efd9b8" },
  green: { label: "Torneo", dark: "#3f6338", light: "#f1efdc" },
  eloup: { label: "Azul", dark: "#3f5f94", light: "#eaf0fa" },
  grey: { label: "Mármol", dark: "#545d68", light: "#f2f3f4" },
  night: { label: "Ébano", dark: "#3c302e", light: "#efe2cd" },
};

/** Free piece sets in public/pieces; authors and licences in its LICENSES.md. */
export const PIECE_SETS: Record<string, string> = {
  celtic: "Staunton",
  spatial: "Moderno",
  fantasy: "Medieval",
  merida: "Clásico",
  cburnett: "Diagrama",
  rhosgfx: "Terracota",
};

const CODES = ["w", "b"].flatMap((c) => ["K", "Q", "R", "B", "N", "P"].map((p) => c + p));

export function pieceUrl(set: string, code: string): string {
  return `${BASE}/pieces/${set in PIECE_SETS ? set : "celtic"}/${code}.svg`;
}

function piecesOf(set: string) {
  return Object.fromEntries(CODES.map((code) => [code, () => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={pieceUrl(set, code)} alt="" draggable={false} className="pointer-events-none h-full w-full drop-shadow-[0_2px_1.5px_rgba(0,0,0,.42)]" />
  )]));
}

export interface BoardArrow {
  uci: string;
  kind: "best" | "played" | "engine";
}

const ARROW = { best: "#127a54", played: "#c42634", engine: "#2f5d8f" };

interface Props {
  fen: string;
  orientation?: Color;
  lastMove?: string | null;
  arrows?: BoardArrow[];
  /** Omit for a read-only board. Return false to reject the move. */
  onMove?: (uci: string) => boolean | void;
  /** Square to point at, for hints. */
  hint?: string | null;
  /** Grade of the last move, pinned to its square. */
  quality?: Quality;
  /** Tint of the last move's squares. */
  tone?: "neutral" | "good" | "bad";
}

export default function Board({ fen, orientation = "w", lastMove, arrows = [], onMove, hint, quality, tone = "neutral" }: Props) {
  const settings = useSettings();
  const themeId = settings && settings.boardTheme in BOARD_THEMES ? settings.boardTheme : "wood";
  const theme = BOARD_THEMES[themeId];
  const set = settings?.pieceSet ?? "celtic";
  const pieces = useMemo(() => piecesOf(set), [set]);
  const [picked, setPicked] = useState<{ square: Square; fen: string } | null>(null);
  const [promotion, setPromotion] = useState<{ from: string; to: string; fen: string } | null>(null);
  const chess = useMemo(() => new Chess(fen), [fen]);
  const heard = useRef(fen);
  const muted = settings?.sound === false;
  useEffect(() => {
    const sound = lastMove && heard.current !== fen ? soundOf(heard.current, lastMove, fen) : null;
    heard.current = fen;
    if (sound && !muted) playSound(sound);
  }, [fen, lastMove, muted]);
  const from = picked?.fen === fen ? picked.square : null;
  const targets = useMemo(() => (from ? chess.moves({ square: from, verbose: true }) : []), [chess, from]);

  const styles: Record<string, React.CSSProperties> = {};
  if (lastMove) {
    const color = { neutral: "rgba(255, 214, 64, .48)", good: "rgba(40, 180, 120, .55)", bad: "rgba(230, 60, 70, .55)" }[tone];
    for (const s of [lastMove.slice(0, 2), lastMove.slice(2, 4)]) styles[s] = { boxShadow: `inset 0 0 0 100px ${color}` };
  }
  if (chess.inCheck()) {
    const king = chess.findPiece({ type: "k", color: chess.turn() })[0];
    styles[king] = { background: "radial-gradient(circle, rgba(230,40,50,.95) 20%, rgba(230,40,50,0) 72%)" };
  }
  if (hint) styles[hint] = { boxShadow: "inset 0 0 0 4px rgba(255, 214, 64, .95), inset 0 0 0 100px rgba(255, 214, 64, .35)" };
  if (from) styles[from] = { boxShadow: "inset 0 0 0 100px rgba(255, 214, 64, .55)" };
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
    <div className="relative aspect-square w-full touch-manipulation select-none overflow-hidden shadow-[0_12px_24px_-6px_rgba(0,0,0,.65)] ring-1 ring-black/50" style={{ background: `${theme.dark} url(${BASE}/boards/${themeId}.webp) 0 0 / 100% 100%` }}>
      <Chessboard
        options={{
          id: "eloup",
          position: fen,
          pieces,
          boardOrientation: orientation === "w" ? "white" : "black",
          lightSquareStyle: { backgroundColor: "transparent" },
          darkSquareStyle: { backgroundColor: "transparent" },
          showNotation: false,
          squareStyles: styles,
          animationDurationInMs: 200,
          allowDragging: !!onMove,
          allowDrawingArrows: false,
          dragActivationDistance: 4,
          arrows: arrows.map((a) => ({ startSquare: a.uci.slice(0, 2), endSquare: a.uci.slice(2, 4), color: ARROW[a.kind] })),
          canDragPiece: ({ piece }) => piece.pieceType[0] === chess.turn(),
          onPieceDrop: ({ sourceSquare, targetSquare }) => !!targetSquare && tryMove(sourceSquare, targetSquare),
          onSquareClick: ({ square }) => onSquare(square),
        }}
      />
      <Coordinates orientation={orientation} dark={theme.dark} light={theme.light} />
      {quality && lastMove && (
        <span className="pointer-events-none absolute z-10 grid h-[5.6%] w-[5.6%]" style={badgeAt(lastMove.slice(2, 4), orientation)}>
          <QualityMark quality={quality} className="h-full w-full text-[clamp(9px,1.6vw,15px)] shadow-[0_1px_4px_rgba(0,0,0,.5)] ring-1 ring-white/80" />
        </span>
      )}
      {promotion?.fen === fen && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-ink/50" role="dialog" aria-label="Elige la pieza de coronación" onClick={() => setPromotion(null)}>
          <div className="flex gap-1 rounded bg-surface p-2">
            {(["q", "r", "b", "n"] as const).map((p) => {
              return (
                <button
                  key={p}
                  className="h-14 w-14 rounded hover:bg-raised"
                  aria-label={{ q: "Dama", r: "Torre", b: "Alfil", n: "Caballo" }[p]}
                  onClick={() => {
                    setPromotion(null);
                    onMove?.(promotion.from + promotion.to + p);
                  }}
                >
                  {pieces[`${chess.turn()}${p.toUpperCase()}`]()}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/** Rank and file inside the edge squares, so the board can use the whole width. */
function Coordinates({ orientation, dark, light }: { orientation: Color; dark: string; light: string }) {
  const files = [..."abcdefgh"];
  const ranks = [..."87654321"];
  if (orientation === "b") { files.reverse(); ranks.reverse(); }
  // The bottom left square is dark on both sides of the board.
  return (
    <div className="pointer-events-none absolute inset-0 font-semibold leading-none [container-type:inline-size]" aria-hidden="true">
      <div className="text-[clamp(9px,2.9cqw,14px)]">
        {ranks.map((r, i) => <span key={r} className="absolute left-[0.6%]" style={{ top: `${i * 12.5 + 0.7}%`, color: i % 2 ? light : dark }}>{r}</span>)}
        {files.map((f, i) => <span key={f} className="absolute bottom-[0.6%]" style={{ right: `${(7 - i) * 12.5 + 0.7}%`, color: i % 2 ? dark : light }}>{f}</span>)}
      </div>
    </div>
  );
}

/** Top right corner of a square, kept inside the board. */
function badgeAt(square: string, orientation: Color): React.CSSProperties {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;
  const col = orientation === "w" ? file : 7 - file;
  const row = orientation === "w" ? 7 - rank : rank;
  return { left: `${Math.min(col * 12.5 + 8.6, 94)}%`, top: `${Math.max(row * 12.5 - 1.8, 0.4)}%` };
}

/** Winning chances as a thin bar under the board, my side on the left. */
export function EvalBar({ score, orientation }: { score: Score | null; orientation: Color }) {
  const mine = score ? winChance(score, orientation) : 50;
  const [me, rival] = orientation === "w" ? ["bg-[#f5f1e9]", "bg-[#171614]"] : ["bg-[#171614]", "bg-[#f5f1e9]"];
  return (
    <div className={`relative mt-1.5 h-1.5 w-full overflow-hidden ring-1 ring-black/40 ${rival}`} role="img" aria-label={score ? `Evaluación ${scoreLabel(score)}` : "Sin evaluación"}>
      <div className={`absolute inset-0 origin-left transition-transform duration-200 ${me}`} style={{ transform: `scaleX(${mine / 100})` }} />
    </div>
  );
}

/** A position to look at, without the weight of the interactive board. */
export function MiniBoard({ fen, orientation = "w" }: { fen: string; orientation?: Color }) {
  const settings = useSettings();
  const theme = settings && settings.boardTheme in BOARD_THEMES ? settings.boardTheme : "wood";
  const cells = [...fen.split(" ")[0].replaceAll("/", "").replace(/\d/g, (n) => ".".repeat(Number(n)))];
  if (orientation === "b") cells.reverse();
  return (
    <div className="grid aspect-square w-full grid-cols-8 grid-rows-8 ring-1 ring-black/40" style={{ background: `url(${BASE}/boards/${theme}.webp) 0 0 / 100% 100%` }} aria-hidden="true">
      {cells.map((c, i) => (c === "." ? <span key={i} /> : (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={i} src={pieceUrl(settings?.pieceSet ?? "celtic", (c < "a" ? "w" : "b") + c.toUpperCase())} alt="" className="h-full w-full" />
      )))}
    </div>
  );
}
