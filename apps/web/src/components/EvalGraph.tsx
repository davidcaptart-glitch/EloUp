"use client";

import { moveNumber } from "@/lib/chess";
import { scoreLabel, winChance } from "@/lib/score";
import type { Color, MoveAnalysis } from "@/lib/types";
import { SEVERITY } from "./ui";

const W = 600;
const H = 96;

/** My winning chances through the game. Tap to jump to a move. */
export default function EvalGraph({ moves, color, ply, onSeek }: { moves: MoveAnalysis[]; color: Color; ply: number; onSeek: (ply: number) => void }) {
  if (moves.length < 2) return null;
  const x = (i: number) => (i / (moves.length - 1)) * W;
  const y = (m: MoveAnalysis) => H - (winChance(m.after, color) / 100) * H;
  const line = moves.map((m, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(m).toFixed(1)}`).join("");
  const current = moves[ply];

  return (
    <div className="panel p-3">
      <div className="mb-1 flex justify-between text-sm text-soft">
        <span>Tus opciones de ganar</span>
        {current && <span className="num text-ink">{Math.round(winChance(current.after, color))} %</span>}
      </div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-24 w-full overflow-visible" aria-hidden="true">
          <path d={`${line}L${W} ${H}L0 ${H}Z`} className="fill-accent/15" />
          <line x1="0" x2={W} y1={H / 2} y2={H / 2} className="stroke-line" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          <path d={line} fill="none" className="stroke-accent" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          {current && <line x1={x(ply)} x2={x(ply)} y1="0" y2={H} className="stroke-ink" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />}
        </svg>
        {moves.map((m, i) =>
          (m.severity === "blunder" || m.severity === "mistake") && (m.ply % 2 === 0) === (color === "w") ? (
            <span
              key={m.ply}
              className={`pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-surface ${SEVERITY[m.severity].bg}`}
              style={{ left: `${(x(i) / W) * 100}%`, top: `${(y(m) / H) * 100}%` }}
            />
          ) : null,
        )}
        <input
          type="range"
          min={0}
          max={moves.length - 1}
          value={Math.max(0, ply)}
          onChange={(e) => onSeek(Number(e.target.value))}
          aria-label="Jugada"
          aria-valuetext={current ? `${moveNumber(ply)} ${current.san}, ${scoreLabel(current.after)}` : "Inicio"}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>
    </div>
  );
}
