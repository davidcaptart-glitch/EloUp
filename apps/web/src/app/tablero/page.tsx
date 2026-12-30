"use client";

import { useMemo, useState } from "react";
import Board, { EvalBar } from "@/components/Board";
import EnginePanel from "@/components/EnginePanel";
import { useEngineLines } from "@/components/hooks";
import { BranchNotice, MoveControls } from "@/components/MoveControls";
import { ErrorNote } from "@/components/ui";
import { useExplorer, type MainMove } from "@/components/useExplorer";
import { assertPlayable, movesOf } from "@/lib/chess";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
interface Setup { start: string; main: MainMove[] }

/** Accepts a FEN or a whole PGN. */
function parseSetup(text: string): Setup {
  const clean = text.trim();
  if (/^[1-8pnbrqkPNBRQK]+(\/[1-8pnbrqkPNBRQK]+){7}(\s|$)/.test(clean)) {
    const parts = clean.split(/\s+/);
    const fen = [...parts, ...["w", "-", "-", "0", "1"].slice(parts.length - 1)].join(" ");
    return { start: assertPlayable(fen).fen(), main: [] };
  }
  const main = movesOf(clean).map((m) => ({ san: m.san, uci: m.from + m.to + (m.promotion ?? ""), before: m.before, after: m.after }));
  if (!main.length) throw new Error("No encuentro una posición FEN ni jugadas en PGN");
  return { start: main[0].before, main };
}

export default function FreeBoard() {
  const [setup, setSetup] = useState<Setup & { key: number }>({ start: START, main: [], key: 0 });
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  function load(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSetup({ ...parseSetup(text), key: setup.key + 1 });
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }
  return (
    <div className="space-y-4">
      <h1>Tablero</h1>
      <Lab key={setup.key} setup={setup}>
        <form onSubmit={load} className="panel space-y-2 p-4">
          <label className="block text-sm font-semibold" htmlFor="setup">Cargar posición (FEN) o partida (PGN)</label>
          <textarea id="setup" className="field min-h-20 py-2 font-mono text-sm" value={text} onChange={(e) => setText(e.target.value)} />
          {error && <ErrorNote>{error}</ErrorNote>}
          <div className="flex gap-2">
            <button className="btn-primary" disabled={!text.trim()}>Cargar</button>
            <button type="button" className="btn-plain" onClick={() => { setSetup({ start: START, main: [], key: setup.key + 1 }); setError(null); }}>Posición inicial</button>
          </div>
        </form>
      </Lab>
    </div>
  );
}

function Lab({ setup, children }: { setup: Setup; children: React.ReactNode }) {
  const ex = useExplorer(setup.start, setup.main);
  const [flipped, setFlipped] = useState(false);
  const [on, setOn] = useState(true);
  const live = useEngineLines(ex.fen, on);
  const arrows = useMemo(() => (live.lines[0]?.pv[0] ? [{ uci: live.lines[0].pv[0], kind: "engine" as const }] : []), [live.lines]);
  const orientation = flipped ? "b" : "w";
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="mx-auto w-full max-w-[min(100%,calc(100dvh-11rem))]">
        <div className="flex gap-1.5">
          <EvalBar score={live.lines[0] ?? null} orientation={orientation} />
          <Board fen={ex.fen} orientation={orientation} lastMove={ex.last} arrows={arrows} onMove={ex.move} />
        </div>
        <MoveControls ex={ex} total={setup.main.length} onFlip={() => setFlipped(!flipped)} />
      </div>
      <div className="space-y-3">
        <BranchNotice ex={ex} />
        <EnginePanel fen={ex.fen} on={on} onToggle={() => setOn(!on)} live={live} onPlay={ex.move} />
        <p className="break-all px-1 font-mono text-xs text-soft">{ex.fen}</p>
        {children}
      </div>
    </div>
  );
}
