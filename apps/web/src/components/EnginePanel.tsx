"use client";

import { figurine, lineToSan } from "@/lib/chess";
import { ENGINE_ID } from "@/lib/engine";
import { scoreLabel } from "@/lib/score";
import type { useEngineLines } from "./hooks";

export default function EnginePanel({ fen, on, onToggle, live, onPlay }: {
  fen: string;
  on: boolean;
  onToggle: () => void;
  live: ReturnType<typeof useEngineLines>;
  onPlay: (uci: string) => void;
}) {
  return (
    <div className="panel">
      <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 px-4">
        <span className="text-sm font-semibold">
          Motor {on && <span className="num font-normal text-soft">{live.depth ? `profundidad ${live.depth}` : "calculando"}</span>}
        </span>
        <input type="checkbox" checked={on} onChange={onToggle} className="h-5 w-5 accent-[rgb(var(--accent))]" aria-label={`Activar ${ENGINE_ID}`} />
      </label>
      {on && (
        <ul className="min-h-[7.5rem] border-t border-line">
          {live.error && <li className="px-4 py-3 text-sm text-blunder">{live.error}</li>}
          {live.lines.map((l, i) =>
            l?.pv.length ? (
              <li key={i}>
                <button className="flex min-h-10 w-full items-baseline gap-3 px-4 py-2 text-left text-sm hover:bg-raised/60" onClick={() => onPlay(l.pv[0])}>
                  <span className="num w-12 shrink-0 font-semibold">{scoreLabel(l)}</span>
                  <span className="truncate text-soft">{lineToSan(fen, l.pv, 8).map(figurine).join(" ")}</span>
                </button>
              </li>
            ) : (
              <li key={i} className="px-4 py-3 text-sm text-soft">La partida ha terminado en esta posición.</li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}
